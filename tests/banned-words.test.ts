import { describe, it, expect } from 'vitest';
import { BANNED_PHRASES, checkText } from '../src/core/banned';

describe('文案红线 checkText', () => {
  it('BANNED_PHRASES 非空且不含会误伤免责声明的词', () => {
    expect(BANNED_PHRASES.length).toBeGreaterThan(5);
    // 免责声明必须能写"不诊断、不治疗任何疾病"，故"治疗"一词本身不得入表
    expect(BANNED_PHRASES).not.toContain('治疗');
  });

  it('命中夸大宣称类短语', () => {
    expect(checkText('坚持训练可以提升智力')).toContain('提升智力');
    expect(checkText('七天完成多巴胺重置')).toContain('多巴胺重置');
    expect(checkText('本课程让你大脑重编程')).toContain('大脑重编程');
    expect(checkText('彻底治愈注意力涣散')).toContain('治愈');
  });

  it('命中无出处讹传类短语', () => {
    expect(checkText('人类注意力只有8秒注意力不如金鱼')).toContain('8秒注意力');
    expect(checkText('你的注意力还不如金鱼吗')).toContain('金鱼');
  });

  it('放行正常文案与免责声明', () => {
    expect(checkText('这是状态测量，不是能力考试。')).toEqual([]);
    expect(checkText('本产品不诊断、不治疗任何疾病；如有困扰请寻求专业帮助。')).toEqual([]);
    expect(checkText('从 2 分钟专注块起步，渐进爬升。')).toEqual([]);
    // 47 秒的严谨表述必须放行
    expect(checkText('研究测得单一屏幕平均停留时长为 47 秒。')).toEqual([]);
  });
});
