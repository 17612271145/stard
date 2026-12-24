class User:
    def __init__(self, name, age):   # 构造方法，self 相当于 JS 的 this
        self.name = name
        self.__age = age             # 双下划线：私有属性（名称改写）

    @property                        # 像属性一样访问方法
    def age(self):
        print(f"获取年龄 {self.__age}")
        return self.__age

    @age.setter
    def age(self, value):
        if value < 0: raise ValueError("年龄不能为负")
        print(f"设置年龄为 {value}")
        self.__age = value

u = User("张三", 18)
u.age = 10
print(u.age)