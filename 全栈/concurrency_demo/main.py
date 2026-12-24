"""并发请求小工具：线程 vs 协程（IO 密集场景对比）

练习知识点：线程（ThreadPoolExecutor）、协程（asyncio / aiohttp）、
            耗时对比、异常捕获

依赖：pip install requests aiohttp
运行：python main.py

三种方式：
    串行   —— 逐个请求，作为对照基准
    线程   —— 用线程池并发发出 10 个请求
    协程   —— 用 asyncio + aiohttp 在单线程事件循环中并发 10 个请求

为什么 IO 密集场景协程有优势：
    网络请求大部分时间在等待对方响应（IO 阻塞），CPU 基本空闲。
    线程和协程都能把这段等待时间重叠起来；但协程由事件循环在单线程内调度，
    没有线程创建/切换开销，也不受 GIL 争抢影响，高并发下更轻量、可扩展。
"""

import asyncio
import time
from concurrent.futures import ThreadPoolExecutor

import aiohttp
import requests

# httpbin 的 delay 接口会等待 0.5 秒再返回，用来模拟「IO 等待为主」的请求。
# 若该站点访问不畅，可自行替换成任意 10 个 URL（例如 https://www.example.com）。
URLS = [f"https://httpbin.org/delay/0.5?n={i}" for i in range(1, 11)]
TIMEOUT = 8       # 单个请求超时（秒）
MAX_WORKERS = 10  # 并发上限


def fetch_sync(url):
    """同步请求单个 URL，返回状态码；失败返回 None。"""
    try:
        resp = requests.get(url, timeout=TIMEOUT)
        return resp.status_code
    except requests.RequestException as e:
        print(f"  [请求失败] {url} -> {e}")
        return None


def run_serial():
    """方式一：串行请求，作为耗时基准。"""
    return [fetch_sync(url) for url in URLS]


def run_threads():
    """方式二：用线程池并发请求 10 个 URL。"""
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        return list(pool.map(fetch_sync, URLS))


async def fetch_async(session, url):
    """协程请求单个 URL，返回状态码；失败返回 None。"""
    try:
        async with session.get(url, timeout=aiohttp.ClientTimeout(total=TIMEOUT)) as resp:
            return resp.status
    except (aiohttp.ClientError, asyncio.TimeoutError) as e:
        print(f"  [请求失败] {url} -> {e}")
        return None


async def run_coroutines():
    """方式三：用 asyncio + aiohttp 并发请求 10 个 URL。"""
    connector = aiohttp.TCPConnector(limit=MAX_WORKERS)
    async with aiohttp.ClientSession(connector=connector) as session:
        tasks = [fetch_async(session, url) for url in URLS]
        return await asyncio.gather(*tasks)


def report(label, results, cost):
    """打印某一种方式的耗时与成功率。"""
    ok = sum(1 for r in results if r is not None)
    print(f"{label:<6} 耗时 {cost:6.3f}s   成功 {ok}/{len(URLS)}")


def main():
    print(f"并发请求 {len(URLS)} 个 URL，单个请求约 0.5s IO 等待\n")

    start = time.perf_counter()
    r1 = run_serial()
    t1 = time.perf_counter() - start
    report("串行", r1, t1)

    start = time.perf_counter()
    r2 = run_threads()
    t2 = time.perf_counter() - start
    report("线程", r2, t2)

    start = time.perf_counter()
    r3 = asyncio.run(run_coroutines())
    t3 = time.perf_counter() - start
    report("协程", r3, t3)

    print("\n结论：IO 等待期间 CPU 空闲，线程/协程可同时发起多个请求把等待重叠起来；")
    print("      协程由事件循环在单线程内调度，无线程创建与上下文切换开销，更适合高并发 IO。")


if __name__ == "__main__":
    main()
