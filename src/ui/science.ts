// 科学依据页（PRODUCT-SPEC §3.8）：证据与局限并陈、预期管理、免责声明
// 话术红线见 src/core/banned.ts；完整调研见 docs/research/

export const SCIENCE_SECTIONS: { title: string; body: string; strength: string }[] = [
  {
    title: '为什么是"渐进阶梯"',
    body: '研究测得人们在单一屏幕上的平均停留时长约为 47 秒、中位数约 40 秒（Gloria Mark 团队二十年纵向研究，已被重复）。' +
      '从 2 分钟起步、逐级加长，对应运动康复的"渐进超负荷"——直接要求 25 分钟番茄钟对重度刷屏者大概率失败。',
    strength: '证据强度：中-强',
  },
  {
    title: '为什么有呼吸引导',
    body: '正念/专注呼吸是少数同时作用于注意力与情绪调节、且有大样本随机对照试验支持的训练：两周、每天 10-20 分钟即有"走神减少"的信号；' +
      '八周是完整周期，剂量-反应关系成立。它不会让你"变聪明"，它练的是"发现走神并拉回来"这个动作本身。',
    strength: '证据强度：中-强（对照越严格，效应越小，但可靠存在）',
  },
  {
    title: '为什么有冲动刹车',
    body: '抑制控制训练（Go/No-Go 范式）对成瘾样行为的元分析效应约 g=0.34，且特异性强：用你自己的刷屏线索做刺激才有效。' +
      '定位是"冲动管理练习"，不宣称提升整体自控力。',
    strength: '证据强度：中',
  },
  {
    title: '为什么有情绪标签与重评',
    body: '用更具体的词描述情绪（情绪粒度）在 24 天现场实验中改善了情绪调节；认知重评是认知行为疗法的金标准技术，前额叶-杏仁核通路有直接脑成像证据。' +
      '两者被设计为分离入口：2024-2026 年研究发现"先标签后重评"会互相干扰。',
    strength: '证据强度：重评强 / 粒度中',
  },
  {
    title: '为什么强调睡眠与运动',
    body: '睡眠不足可能影响注意与情绪调节。应用根据自报睡眠提供休息与训练负荷建议，不估算个人训练收益。' +
      '有氧运动（每次 30-50 分钟、每周 3-5 次）通过 BDNF 支持执行功能，是恢复的外部加速器。',
    strength: '证据强度：强',
  },
  {
    title: '为什么有 if-then 计划',
    body: '执行意图（"当 X 发生，我就做 Y"）的元分析效应量 d≈0.65，覆盖 94 项测试、8000+ 人，是本产品中效费比最高的干预——成本几乎为零。',
    strength: '证据强度：强',
  },
  {
    title: '诚实的边界',
    body: '脑力小游戏对真实能力的"远迁移"基本不存在（Simons 等 2016 系统综述；Lumosity 因夸大宣传被美国 FTC 处罚）——所以本产品的游戏化刻意克制，' +
      '专注块、情绪词数、失手记录反映练习过程，不能据此证明学习或工作能力改善。本应用尚未验证长期效果。"7 天排毒重置"式的说法没有科学依据。',
    strength: '证据强度：强（反面证据同样重要）',
  },
];

export function renderScience(root: HTMLElement, done: () => void): void {
  window.scrollTo(0, 0);
  root.innerHTML = `
    <div class="page-heading"><h1>科学与边界</h1></div>
    <div>
      ${SCIENCE_SECTIONS.map(sec => `
        <details class="setting-group"><summary>${sec.title}</summary>
          <p>${sec.body}</p><p class="dim">${sec.strength}</p>
        </details>`).join('')}
      <div class="card">
        <b>预期管理</b>
        <p class="dim" style="margin:6px 0 0">练习记录能帮你回顾习惯，不代表注意力一定改善。</p>
      </div>
      <div class="card">
        <b>免责声明</b>
        <p class="dim" style="margin:6px 0 0">本产品是技能训练工具，不诊断、不治疗任何疾病，不用于替代专业医疗或心理帮助。如果你感到持续的强烈困扰，请寻求专业人士帮助。记录保存在本机，不会自动上传。</p>
      </div>
      <button id="science-back" data-back>返回</button>
    </div>`;
  root.querySelector('#science-back')!.addEventListener('click', done);
}
