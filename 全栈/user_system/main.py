"""用户登录注册控制台版 —— 程序入口（day01-08 综合练习）

项目结构：
    main.py              主循环与菜单分发（循环、函数、异常捕获）
    storage.py           数据层：dict 存用户 + 文件读写（dict、文件读写、异常捕获）
    pages/home.py        首页与菜单展示
    pages/register.py    注册页面
    pages/login.py       登录页面
    pages/balance.py     查余额页面
    data/users.json      用户数据文件（JSON 与 dict 一一对应）

运行方式：python main.py
说明：这里只搭好系统骨架，函数体中的 TODO 由你自己实现。
"""

from pages import home, register, login, balance
from storage import load_users, save_users


def main():
    """程序主循环：加载数据 -> 显示菜单 -> 按选择分发到各页面。

    练习知识点：循环、函数、条件分支、异常捕获
    TODO:
        1. 调用 load_users() 得到用户字典 users（文件读写 + 异常捕获）
        2. 维护当前登录用户 current_user（未登录为 None）
        3. 用 while 循环保持程序运行，直到用户选择 0 退出
        4. 每轮调用 home.show_menu() 显示菜单，再读取用户输入
        5. 用 if / elif（或 match）分发：
               1 -> register.show(users)
               2 -> login.show(users)       # 成功后记录 current_user
               3 -> balance.show(users, current_user)
               0 -> 退出循环
        6. 用户数据发生变化时调用 save_users(users) 持久化
        7. 用 try / except 捕获输入转换等异常，避免程序崩溃
    """
    # TODO: 在此编写主循环
    pass


if __name__ == "__main__":
    main()
