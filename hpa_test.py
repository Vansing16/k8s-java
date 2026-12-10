#!/usr/bin/env python3
"""
Unified Load, 10s-Join Spike & Stress Tester for k8s-java HPA Testing.
Pure Python 3 stdlib (no pip install required).

Matches k8s/04-ingress.yaml routes:
  - frontend : GET /, GET /health, GET /api/status
  - product  : GET /api/products, GET /api/products/1  (+ optional POST /api/products)
  - order    : GET /api/orders, GET /api/orders/501    (+ optional POST /api/orders)
"""

import argparse
import http.client
import json
import random
import signal
import sys
import threading
import time
from collections import Counter
from urllib.parse import urlparse


def build_requests(target: str, include_writes: bool):
    frontend_reqs = [
        ("GET", "/", None),
        ("GET", "/health", None),
        ("GET", "/api/status", None),
    ]
    product_reqs = [
        ("GET", "/api/products", None),
        ("GET", "/api/products/1", None),
    ]
    order_reqs = [
        ("GET", "/api/orders", None),
        ("GET", "/api/orders/501", None),
    ]

    if include_writes:
        product_reqs.append((
            "POST",
            "/api/products",
            json.dumps({
                "name": "HPA Load Test Item",
                "description": "Synthetic product for stress testing",
                "price": 19.99,
                "stock": 50,
                "category": "LoadTest",
            }),
        ))
        order_reqs.append((
            "POST",
            "/api/orders",
            json.dumps({
                "customerName": "Load Tester",
                "customerEmail": "loadtest@example.com",
                "items": [{
                    "productId": 1,
                    "productName": "DevOps Starter Toolkit",
                    "quantity": 1,
                    "unitPrice": 49.99,
                }],
            }),
        ))

    if target == "frontend":
        return frontend_reqs
    if target == "product":
        return product_reqs
    if target == "order":
        return order_reqs
    return frontend_reqs + product_reqs + order_reqs


class RateLimiter:
    """Thread-safe pacing limiter for exact RPS control (0 = uncapped)."""

    def __init__(self):
        self.lock = threading.Lock()
        self.next_slot = 0.0

    def wait_turn(self, get_rps, stop_event: threading.Event, is_active) -> bool:
        while not stop_event.is_set() and is_active():
            rps = get_rps()
            if rps <= 0:
                return True
            interval = 1.0 / rps
            with self.lock:
                now = time.monotonic()
                if self.next_slot <= now:
                    self.next_slot = max(now - interval, self.next_slot) + interval
                    return True
                delay = self.next_slot - now
            stop_event.wait(min(delay, 0.05))
        return False


class Stats:
    def __init__(self):
        self.lock = threading.Lock()
        self.all_latencies = []
        self.total_requests = 0
        self.total_errors = 0
        self.total_statuses = Counter()
        self.reset_window()

    def reset_window(self):
        self.window_latencies = []
        self.window_statuses = Counter()
        self.window_errors = 0

    def record(self, status_code: int | None, latency_ms: float):
        with self.lock:
            self.total_requests += 1
            self.window_latencies.append(latency_ms)
            self.all_latencies.append(latency_ms)
            if status_code is None:
                self.window_errors += 1
                self.total_errors += 1
            else:
                self.window_statuses[status_code] += 1
                self.total_statuses[status_code] += 1

    def snapshot_and_reset(self):
        with self.lock:
            lats = self.window_latencies
            statuses = dict(self.window_statuses)
            errors = self.window_errors
            self.reset_window()
        return lats, statuses, errors


def percentile(sorted_vals, pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, int(len(sorted_vals) * pct / 100.0))
    return sorted_vals[idx]


def make_connection(scheme: str, host: str, port: int, timeout: float):
    if scheme == "https":
        return http.client.HTTPSConnection(host, port, timeout=timeout)
    return http.client.HTTPConnection(host, port, timeout=timeout)


def worker_loop(
    worker_id: int,
    state: dict,
    limiter: RateLimiter,
    stop_event: threading.Event,
    scheme: str,
    host: str,
    port: int,
    base_path: str,
    host_header: str | None,
    requests_pool: list,
    timeout: float,
    think_ms: int,
    stats: Stats,
):
    conn = None
    headers_base = {"Connection": "keep-alive"}
    if host_header:
        headers_base["Host"] = host_header

    def is_active():
        return worker_id < state["workers"]

    def get_rps():
        return state["rps"]

    while not stop_event.is_set():
        if not is_active():
            time.sleep(0.05)
            continue

        if not limiter.wait_turn(get_rps, stop_event, is_active):
            continue

        method, path, body = random.choice(requests_pool)
        full_path = f"{base_path}{path}"
        headers = dict(headers_base)
        if body is not None:
            headers["Content-Type"] = "application/json"

        start = time.perf_counter()
        try:
            if conn is None:
                conn = make_connection(scheme, host, port, timeout)
            conn.request(method, full_path, body=body, headers=headers)
            resp = conn.getresponse()
            resp.read()
            stats.record(resp.status, (time.perf_counter() - start) * 1000.0)
        except Exception:
            stats.record(None, (time.perf_counter() - start) * 1000.0)
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
                conn = None

        if think_ms > 0:
            stop_event.wait(think_ms / 1000.0)

    if conn is not None:
        try:
            conn.close()
        except Exception:
            pass


def print_window(phase: str, elapsed: float, workers: int, interval: float, stats: Stats):
    lats, statuses, errors = stats.snapshot_and_reset()
    count = len(lats)
    rps = count / max(interval, 0.001)
    lats.sort()
    avg = sum(lats) / count if count else 0.0
    p95 = percentile(lats, 95)
    p99 = percentile(lats, 99)
    ok = sum(v for k, v in statuses.items() if 200 <= k < 400)
    err_4xx = sum(v for k, v in statuses.items() if 400 <= k < 500)
    err_5xx = sum(v for k, v in statuses.items() if k >= 500)

    print(
        f"[{elapsed:6.1f}s] {phase:<12} | users={workers:<3} | "
        f"RPS={rps:7.1f} | avg={avg:6.1f}ms p95={p95:6.1f}ms p99={p99:6.1f}ms | "
        f"2xx={ok} 4xx={err_4xx} 5xx={err_5xx} net_err={errors}",
        flush=True,
    )


def run_phase(
    phase_name,
    duration,
    start_workers,
    end_workers,
    start_rps,
    end_rps,
    state,
    stats,
    stop_event,
    test_start,
    report_interval,
):
    phase_start = time.monotonic()
    phase_end = phase_start + duration
    next_report = phase_start + report_interval

    while not stop_event.is_set():
        now = time.monotonic()
        if now >= phase_end:
            break
        progress = min(1.0, (now - phase_start) / max(duration, 0.001))
        state["workers"] = int(round(start_workers + (end_workers - start_workers) * progress))
        state["rps"] = start_rps + (end_rps - start_rps) * progress

        if now >= next_report:
            print_window(phase_name, now - test_start, state["workers"], report_interval, stats)
            next_report += report_interval

        time.sleep(min(0.2, max(0.01, phase_end - now)))

    if not stop_event.is_set():
        rem = time.monotonic() - (next_report - report_interval)
        if rem > 0.2:
            print_window(phase_name, time.monotonic() - test_start, state["workers"], rem, stats)


def run_test(args):
    parsed = urlparse(args.url)
    scheme = parsed.scheme or "http"
    host = parsed.hostname
    if not host:
        sys.exit(f"Invalid URL: {args.url}")
    port = parsed.port or (443 if scheme == "https" else 80)
    base_path = parsed.path.rstrip("/")

    requests_pool = build_requests(args.target, args.include_writes)
    stats = Stats()
    limiter = RateLimiter()
    stop_event = threading.Event()
    state = {"workers": 0, "rps": 0.0}

    signal.signal(signal.SIGINT, lambda *_: (print("\nStopping test...", flush=True), stop_event.set()))

    if args.mode == "load":
        max_workers = args.workers
    else:
        steps = [int(x.strip()) for x in args.steps.split(",") if x.strip()]
        max_workers = max(steps)

    print("=" * 108)
    print(
        f"Mode: {args.mode.upper()} | Target: {args.target} | URL: {args.url} | "
        f"RPS cap: {args.rps if args.rps > 0 else 'UNCAPPED'} | Ramp-up: {args.ramp_up}s"
    )
    print(f"Endpoints: {[f'{m} {p}' for m, p, _ in requests_pool]}")
    if args.include_writes:
        print("WARNING: --include-writes enabled (POST grows in-memory ConcurrentHashMap heap).")
    print("Watch HPA live -> kubectl get hpa -w   |   kubectl top pods")
    print("=" * 108)

    threads = [
        threading.Thread(
            target=worker_loop,
            args=(
                i, state, limiter, stop_event, scheme, host, port, base_path,
                args.host_header, requests_pool, args.timeout, args.think_ms, stats,
            ),
            daemon=True,
        )
        for i in range(max_workers)
    ]
    for t in threads:
        t.start()

    test_start = time.monotonic()
    try:
        if args.mode == "load":
            if args.ramp_up > 0:
                run_phase(
                    "RAMP-UP",
                    args.ramp_up,
                    1,
                    args.workers,
                    max(1.0, args.rps * 0.1) if args.rps > 0 else 0.0,
                    float(args.rps),
                    state,
                    stats,
                    stop_event,
                    test_start,
                    args.interval,
                )
            run_phase(
                "LOAD",
                args.duration,
                args.workers,
                args.workers,
                float(args.rps),
                float(args.rps),
                state,
                stats,
                stop_event,
                test_start,
                args.interval,
            )
        else:
            prev_w = 1
            for w in steps:
                if stop_event.is_set():
                    break
                if args.ramp_up > 0 and prev_w == 1:
                    run_phase(
                        f"RAMP-{w}",
                        args.ramp_up,
                        1,
                        w,
                        0.0,
                        0.0,
                        state,
                        stats,
                        stop_event,
                        test_start,
                        args.interval,
                    )
                run_phase(
                    f"STRESS-{w}",
                    args.step_duration,
                    w,
                    w,
                    0.0,
                    0.0,
                    state,
                    stats,
                    stop_event,
                    test_start,
                    args.interval,
                )
                prev_w = w

        if args.cooldown > 0 and not stop_event.is_set():
            run_phase(
                "COOLDOWN",
                args.cooldown,
                0,
                0,
                0.0,
                0.0,
                state,
                stats,
                stop_event,
                test_start,
                args.interval,
            )
    finally:
        state["workers"] = 0
        stop_event.set()
        for t in threads:
            t.join(timeout=2.0)

    total_time = time.monotonic() - test_start
    all_lats = sorted(stats.all_latencies)
    p50 = percentile(all_lats, 50)
    p95 = percentile(all_lats, 95)
    p99 = percentile(all_lats, 99)
    bad = stats.total_errors + sum(v for k, v in stats.total_statuses.items() if k >= 500)
    err_pct = (bad / stats.total_requests * 100.0) if stats.total_requests else 0.0
    verdict = "PASS" if err_pct < 0.5 and p95 < 300 else ("WARN" if err_pct < 2.0 and p95 < 1000 else "FAIL")

    print("=" * 108)
    print(
        f"SUMMARY ({verdict}) | Duration: {total_time:.1f}s | Total Reqs: {stats.total_requests} | "
        f"p50={p50:.1f}ms p95={p95:.1f}ms p99={p99:.1f}ms | "
        f"5xx+NetErr: {bad} ({err_pct:.2f}%) | Statuses: {dict(stats.total_statuses)}"
    )
    print("=" * 108)


def main():
    parser = argparse.ArgumentParser(description="HPA Load, Spike & Stress Tester for k8s-java")
    parser.add_argument("--url", required=True, help="Ingress or Service URL (e.g. http://localhost)")
    parser.add_argument("--host-header", default=None, help="Optional Host header for Ingress")
    parser.add_argument("--mode", choices=["load", "stress"], default="load")
    parser.add_argument("--target", choices=["all", "frontend", "product", "order"], default="all")
    parser.add_argument("--workers", type=int, default=50, help="[load] Target concurrent users (default: 50)")
    parser.add_argument("--rps", type=float, default=0.0, help="[load] Target requests/sec cap, 0 = uncapped (default: 0)")
    parser.add_argument("--ramp-up", type=int, default=10, help="Seconds to smoothly join users (default: 10)")
    parser.add_argument("--duration", type=int, default=150, help="[load] Hold duration in seconds (default: 150)")
    parser.add_argument("--steps", default="20,50,100,150,200", help="[stress] Comma-separated worker steps")
    parser.add_argument("--step-duration", type=int, default=45, help="[stress] Seconds per step (default: 45)")
    parser.add_argument("--cooldown", type=int, default=120, help="Cooldown seconds at 0 load to watch scale-down")
    parser.add_argument("--interval", type=float, default=5.0, help="Print interval in seconds (default: 5)")
    parser.add_argument("--timeout", type=float, default=5.0, help="HTTP timeout in seconds (default: 5)")
    parser.add_argument("--think-ms", type=int, default=0, help="Optional per-worker delay in ms")
    parser.add_argument("--include-writes", action="store_true", help="Include POST requests (tests RAM growth too)")
    run_test(parser.parse_args())


if __name__ == "__main__":
    main()
