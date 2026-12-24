"""数据层：用 dict 存用户，并负责与文件读写交互。

练习知识点：dict、文件读写、异常捕获、json 模块
数据文件：data/users.json，结构示例（用户名作为 key）：
    {
        "jeff": {"password": "123456", "balance": 1000}
    }
"""

import json
import os

DATA_FILE = os.path.join(os.path.dirname(__file__), "data", "users.json")


def load_users():
    """从文件读取用户字典。

    练习知识点：文件读写、json.loads、异常捕获
    TODO:
        - 用 with open(DATA_FILE, "r", encoding="utf-8") as f: 读取内容
        - 空文件或首次运行时可能出现 FileNotFoundError / json.JSONDecodeError，
          用 try / except 捕获并返回空 dict {}
        - 返回读到的 dict
    :return: dict
    """
    # TODO: 在此编写读取逻辑
    pass


def save_users(users):
    """把用户字典写入文件。

    练习知识点：文件读写、json.dump、异常捕获
    TODO:
        - 用 with open(DATA_FILE, "w", encoding="utf-8") as f: 写入
        - 使用 json.dump(users, f, ensure_ascii=False, indent=2)
        - 用 try / except 捕获 OSError 等写入异常并给出提示
    :param users: dict 用户字典
    """
    # TODO: 在此编写保存逻辑
    pass
