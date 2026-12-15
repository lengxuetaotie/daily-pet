<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">Profile</p>
      <h1 class="page__title">我的</h1>
      <p class="page__subtitle">M0 占位页，账户与设置将在后续里程碑接入。</p>
    </header>

    <div class="profile-card">
      <van-icon name="user-circle-o" size="48" color="#07c160" />
      <div>
        <div class="profile-card__name">未登录</div>
        <div class="profile-card__hint">本地数据已保存在当前设备</div>
      </div>
    </div>

    <van-cell-group inset title="设置">
      <van-cell title="提醒设置" label="每日打卡提醒（待接入）" />
      <van-cell title="数据备份" label="本地导出与恢复（待接入）" />
      <van-cell title="关于" value="M0 工程骨架" />
    </van-cell-group>
  </section>
</template>
