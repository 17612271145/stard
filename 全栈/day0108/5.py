# 生成器：yield 惰性产出，不一次性占内存，适合大文件/大结果集
def read_lines(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            yield line.strip()   # 函数暂停并产出一个值，下次从此处继续

for line in read_lines("big.txt"):
    print(line)

# 生成器表达式
squares = (x*x for x in range(1000000))  # 几乎不占内存