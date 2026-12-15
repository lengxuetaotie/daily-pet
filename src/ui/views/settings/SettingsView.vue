<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">Settings</p>
      <h1 class="page__title">我的</h1>
      <p class="page__subtitle">M0 占位页，提醒、导出导入与设置将在 M1 接入。</p>
    </header>

    <div class="profile-card">
      <van-icon name="user-circle-o" size="48" color="#07c160" />
      <div>
        <div class="profile-card__name">未命名</div>
        <div class="profile-card__hint">本地数据已保存在当前设备</div>
      </div>
    </div>

    <van-cell-group inset title="设置">
      <van-cell title="提醒设置" label="单个全局时间提醒（待接入）" />
      <van-cell title="数据备份" label="导出 / 导入 JSON 快照（待接入）" />
      <van-cell title="关于" value="M0 工程骨架" />
    </van-cell-group>
  </section>
</template>
