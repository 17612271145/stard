#不可变 str、int、float、bool、None、tuple
#可变 list、dict、set
a = [1, 2, 3]
b = a
a.append(4)
print(a)
print(b)