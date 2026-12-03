interface EmptyStateProps {
  onAddFolder: () => void;
}

export function EmptyState({ onAddFolder }: EmptyStateProps) {
  return (
    <section className="empty-state">
      <div className="empty-icon">H</div>
      <h2>把散落各处的 AI HTML 产物统一收进书架</h2>
      <p className="empty-lead">
        HtmlShelf 全程本地只读扫描并提取标题与大纲索引，不上传任何文件、不改动原文件。
      </p>

      <div className="empty-tips">
        <div className="empty-tip-box">
          <h3>去哪找 AI 产出的 HTML？</h3>
          <ul>
            <li>Claude Code / AI 助手在项目根目录或 docs/、reports/ 下生成的规格与计划</li>
            <li>浏览器的「下载」文件夹中保存的报告与交互原型</li>
            <li>本项目的 test-fixtures/ 目录（内置 3 个验收样例）</li>
          </ul>
        </div>
        <div className="empty-tip-box">
          <h3>如何授权第一个文件夹？</h3>
          <ul>
            <li>点击下方「添加文件夹」按钮</li>
            <li>在系统选择器中选中存放 HTML 的目录（支持多文件夹）</li>
            <li>HtmlShelf 将自动跳过 node_modules 与隐藏目录并建立索引</li>
          </ul>
        </div>
      </div>

      <button type="button" className="btn btn-primary" onClick={onAddFolder}>
        添加第一个文件夹
      </button>
    </section>
  );
}
