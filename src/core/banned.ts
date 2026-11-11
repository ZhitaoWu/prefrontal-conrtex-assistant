// 文案红线（PRODUCT-SPEC §3.8 / 总结论 C9）
// 注意：'治疗'一词不得入表——免责声明"不诊断、不治疗任何疾病"必须可以书写。
export const BANNED_PHRASES = [
  '提升智力',
  '提升智商',
  '提高智商',
  '提升记忆力',
  '改善记忆力',
  '增强记忆力',
  '多巴胺重置',
  '大脑重编程',
  '重塑大脑',
  '治愈',
  '延缓痴呆',
  '预防老年痴呆',
  '治疗成瘾',
  '治疗ADHD',
  '治疗多动症',
  '8秒注意力',
  '金鱼',
] as const;

/** 返回文本中命中的禁用短语列表；空数组 = 通过 */
export function checkText(text: string): string[] {
  return BANNED_PHRASES.filter(p => text.includes(p));
}
