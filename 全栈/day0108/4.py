import functools, time

def timer(func):
    @functools.wraps(func)      # 保留原函数名和文档
    def wrapper(*args, **kwargs):
        start = time.time()
        result = func(*args, **kwargs)
        print(f"{func.__name__} 耗时 {time.time()-start:.3f}s")
        return result
    return wrapper

@timer
def query(name):
    time.sleep(0.1)
    return f"ok, {name}"

test = query('jeff')

print(test)