# 位置参数 / 默认参数 / *args（可变位置） / 关键字参数 / **kwargs（可变关键字）
def register(name, age, *, city="上海", **kwargs):
    """* 之后的参数必须按关键字传；**kwargs 接收其余键值对"""
    print(name, age, city, kwargs)

register("张三", 18, city="北京", sex="男")

def register1(name,age,*age1,**age2):
    print(name,age,age1,age2)
    print(age1[0])

register1("张三",18,181,182,sex="男",city="北京")