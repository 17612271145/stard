<template>
  <el-row :gutter="16">
    <el-col :span="12">
      <el-card shadow="never">
        <template #header>基本信息</template>
        <el-form :model="baseForm" label-width="80px">
          <el-form-item label="用户名">
            <el-input :model-value="userStore.userInfo?.username" disabled />
          </el-form-item>
          <el-form-item label="昵称">
            <el-input v-model="baseForm.nickname" placeholder="请输入昵称" />
          </el-form-item>
          <el-form-item label="角色">
            <el-input :model-value="userStore.userInfo?.role" disabled />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="baseLoading" @click="saveBase">保存修改</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </el-col>

    <el-col :span="12">
      <el-card shadow="never">
        <template #header>修改密码</template>
        <el-form :model="pwdForm" :rules="pwdRules" ref="pwdRef" label-width="80px">
          <el-form-item label="原密码" prop="oldPassword">
            <el-input v-model="pwdForm.oldPassword" type="password" show-password />
          </el-form-item>
          <el-form-item label="新密码" prop="newPassword">
            <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="至少 6 位" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="pwdLoading" @click="savePwd">更新密码</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </el-col>
  </el-row>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { updateProfile } from '@/api/auth'
import { useUserStore } from '@/store/user'

const userStore = useUserStore()
const baseForm = reactive({ nickname: userStore.userInfo?.nickname || '' })
const baseLoading = ref(false)
const pwdLoading = ref(false)
const pwdRef = ref()
const pwdForm = reactive({ oldPassword: '', newPassword: '' })
const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [{ required: true, min: 6, message: '新密码至少 6 位', trigger: 'blur' }],
}

watch(
  () => userStore.userInfo?.nickname,
  (value) => {
    baseForm.nickname = value || ''
  }
)

async function saveBase() {
  baseLoading.value = true
  try {
    userStore.userInfo = await updateProfile({ nickname: baseForm.nickname })
    ElMessage.success('资料已保存')
  } finally {
    baseLoading.value = false
  }
}

async function savePwd() {
  await pwdRef.value.validate()
  pwdLoading.value = true
  try {
    await updateProfile({ ...pwdForm })
    ElMessage.success('密码已更新，请重新登录')
    await userStore.logout()
    window.location.href = '/login'
  } finally {
    pwdLoading.value = false
  }
}
</script>
