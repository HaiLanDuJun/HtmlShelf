import { describe, expect, it } from 'vitest';
import { extractHtmlMetadata } from '../metadata';

describe('extractHtmlMetadata', () => {
  it('Case 1: extracts title, meta description, first h1, and h1-h3 headings', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>  AI 架构设计规格说明书  </title>
          <meta name="description" content="包含系统分层、数据模型与接口契约的完整方案。" />
        </head>
        <body>
          <h1>系统架构总览</h1>
          <h2>核心模块</h2>
          <h3>存储层设计</h3>
          <h4>细节补充（不进入 h1-h3 索引）</h4>
        </body>
      </html>
    `;

    const result = extractHtmlMetadata(html, 'fallback.html');

    expect(result.titleTag).toBe('AI 架构设计规格说明书');
    expect(result.title).toBe('AI 架构设计规格说明书');
    expect(result.firstH1).toBe('系统架构总览');
    expect(result.description).toBe('包含系统分层、数据模型与接口契约的完整方案。');
    expect(result.headings).toEqual(['系统架构总览', '核心模块', '存储层设计']);
    expect(result.headingsText).toBe('系统架构总览 核心模块 存储层设计');
  });

  it('Case 2: falls back to first h1 as title when <title> is missing or empty', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>   </title>
        </head>
        <body>
          <h1>Q4 产品研发复盘报告</h1>
          <h2>关键指标达成</h2>
          <p>正文内容不应被存入 headingsText。</p>
        </body>
      </html>
    `;

    const result = extractHtmlMetadata(html, 'report.html');

    expect(result.titleTag).toBe('');
    expect(result.firstH1).toBe('Q4 产品研发复盘报告');
    expect(result.title).toBe('Q4 产品研发复盘报告');
    expect(result.description).toBe('');
    expect(result.headings).toEqual(['Q4 产品研发复盘报告', '关键指标达成']);
    expect(result.headingsText).toBe('Q4 产品研发复盘报告 关键指标达成');
  });

  it('Case 3: handles chaotic heading hierarchy, skipped levels, nested inline tags, and multiple h1s', () => {
    const html = `
      <html>
        <body>
          <h3>前置摘要（先出现 h3）</h3>
          <h1>主章节 <span>一</span></h1>
          <h3>跳过 h2 直接写 h3</h3>
          <h1>主章节二</h1>
          <h2>子章节 2.1</h2>
          <h4>四级标题</h4>
        </body>
      </html>
    `;

    const result = extractHtmlMetadata(html, 'chaotic.htm');

    expect(result.titleTag).toBe('');
    expect(result.firstH1).toBe('主章节 一');
    expect(result.title).toBe('主章节 一');
    expect(result.headings).toEqual([
      '前置摘要（先出现 h3）',
      '主章节 一',
      '跳过 h2 直接写 h3',
      '主章节二',
      '子章节 2.1',
    ]);
    expect(result.headingsText).not.toContain('四级标题');
  });

  it('Case 4: handles empty or whitespace-only file gracefully without throwing', () => {
    const emptyRes = extractHtmlMetadata('', 'empty.html');
    expect(emptyRes).toEqual({
      title: 'empty.html',
      titleTag: '',
      firstH1: '',
      description: '',
      headings: [],
      headingsText: '',
    });

    const blankRes = extractHtmlMetadata('   \n\t  ');
    expect(blankRes).toEqual({
      title: '',
      titleTag: '',
      firstH1: '',
      description: '',
      headings: [],
      headingsText: '',
    });
  });

  it('Case 5: ignores fake tags inside HTML comments/scripts and supports uppercase meta attributes', () => {
    const html = `
      <html>
        <head>
          <!-- <title>注释里的假标题</title> -->
          <META NAME="DESCRIPTION" CONTENT="大写 META 描述测试" />
        </head>
        <body>
          <script>const fake = "<h1>脚本里的假标题</h1>";</script>
          <h1>真实的一级标题</h1>
          <h2>真实二级标题</h2>
        </body>
      </html>
    `;

    const result = extractHtmlMetadata(html, 'edge.html');

    expect(result.title).toBe('真实的一级标题');
    expect(result.description).toBe('大写 META 描述测试');
    expect(result.headings).toEqual(['真实的一级标题', '真实二级标题']);
    expect(result.headingsText).not.toContain('脚本里的假标题');
  });
});
