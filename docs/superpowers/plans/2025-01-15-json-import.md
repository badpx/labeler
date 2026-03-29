# JSON 导入功能实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现 JSON 标注文件导入功能，支持继续编辑之前的打标任务，智能匹配文件并提示未匹配记录。

**Architecture:** 在 app.js 中添加导入处理方法，通过文件选择器读取 JSON，验证数据格式，与当前图片目录匹配，过滤无效记录并更新标注数据和文件列表状态。

**Tech Stack:** 原生 JavaScript, HTML5 File API, JSON.parse

---

## 文件结构

- **index.html** - 添加「导入JSON」按钮
- **js/app.js** - 添加导入处理逻辑、文件解析、数据匹配、状态更新
- **js/annotation.js** - 已有 `importFromJSON` 方法可直接使用

---

## Task 1: 添加导入按钮到界面

**Files:**
- Modify: `index.html:43-55` (toolbar actions 区域)

- [ ] **Step 1: 在导出按钮前添加导入按钮**

在 `index.html` 的 toolbar-section actions 区域，找到导出按钮，在其前添加导入按钮：

```html
<button id="importBtn" class="btn" title="导入JSON">
    <span class="icon">📂</span> 导入
</button>
```

- [ ] **Step 2: 验证按钮显示**

启动 HTTP 服务，打开浏览器，确认工具栏显示「导入」按钮。

---

## Task 2: 添加导入处理核心逻辑

**Files:**
- Modify: `js/app.js:40-73` (cacheElements 方法)
- Modify: `js/app.js:186-243` (bindEvents 方法)
- Modify: `js/app.js:720+` (exportAnnotations 方法之后)

- [ ] **Step 1: 缓存导入按钮和文件输入元素**

在 `cacheElements()` 方法中添加导入相关元素：

```javascript
// 在 elements 对象中添加
importBtn: document.getElementById('importBtn'),
importInput: (() => {
    // 动态创建隐藏的 file input
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    document.body.appendChild(input);
    return input;
})()
```

- [ ] **Step 2: 绑定导入按钮事件**

在 `bindEvents()` 方法中添加导入事件监听（在导出按钮事件后添加）：

```javascript
// 导入按钮
elements.importBtn.addEventListener('click', () => elements.importInput.click());
elements.importInput.addEventListener('change', (e) => this.handleImportJSON(e));
```

- [ ] **Step 3: 实现 handleImportJSON 方法**

在 `exportAnnotations()` 方法后添加导入处理方法：

```javascript
/**
 * 处理 JSON 导入
 * @param {Event} e
 */
async handleImportJSON(e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
        // 读取文件内容
        const text = await file.text();
        const data = JSON.parse(text);

        // 验证数据格式
        if (!data || typeof data !== 'object') {
            throw new Error('无效的 JSON 格式');
        }

        // 获取所有图片文件名
        const imageNames = Object.keys(data);
        if (imageNames.length === 0) {
            alert('JSON 中未找到标注数据');
            return;
        }

        // 检查是否有加载图片目录
        if (this.images.length === 0) {
            alert('请先选择图片目录，再导入 JSON 文件');
            return;
        }

        // 构建当前图片文件名集合（仅文件名，不含路径）
        const currentImageNames = new Set(this.images.map(img => img.name));

        // 匹配验证
        const matchedRecords = [];
        const unmatchedRecords = [];

        for (const imageName of imageNames) {
            if (currentImageNames.has(imageName)) {
                matchedRecords.push(imageName);
            } else {
                unmatchedRecords.push(imageName);
            }
        }

        // 如果所有记录都匹配不到，直接报错
        if (matchedRecords.length === 0) {
            alert(`JSON 中的 ${unmatchedRecords.length} 条记录在当前图片目录中都找不到对应文件，导入已取消`);
            return;
        }

        // 过滤数据，只保留匹配的记录
        const filteredData = {};
        for (const imageName of matchedRecords) {
            filteredData[imageName] = data[imageName];
        }

        // 导入数据到 AnnotationManager
        this.annotationManager.importFromJSON(filteredData);

        // 刷新当前图片的标注显示
        if (this.currentImageIndex >= 0) {
            const currentImage = this.images[this.currentImageIndex];
            this.canvasManager.setAnnotations(
                this.annotationManager.getAnnotationsForImage(currentImage.name)
            );
        }

        // 更新文件列表以显示已标注状态
        this.updateFileList();

        // 提示导入结果
        if (unmatchedRecords.length > 0) {
            alert(`导入成功！JSON 中的 ${unmatchedRecords.length} 条记录在当前图片目录中找不到对应文件，已自动剔除，剩余 ${matchedRecords.length} 条记录导入成功。`);
        } else {
            alert(`导入成功！共 ${matchedRecords.length} 条记录。`);
        }

    } catch (error) {
        console.error('导入 JSON 失败:', error);
        alert('JSON 文件格式不正确，请检查文件内容');
    } finally {
        // 重置 input，允许再次选择同一文件
        e.target.value = '';
    }
}
```

- [ ] **Step 4: 测试导入功能**

1. 准备测试数据：
   - 创建一个包含标注数据的 JSON 文件
   - 确保 JSON 中的图片名与实际图片匹配

2. 测试场景：
   - 先选择图片目录，再导入 JSON → 应该成功，文件列表显示已标注状态
   - JSON 中有但目录中没有的图片 → 提示剔除数量
   - 目录中有但 JSON 中没有的图片 → 显示为未标注
   - JSON 中所有图片都找不到 → 报错，导入取消
   - 格式错误的 JSON → 提示格式不正确

---

## Task 3: 添加键盘快捷键支持（可选）

**Files:**
- Modify: `js/app.js:177-184`

- [ ] **Step 1: 为导入按钮添加键盘快捷键**

在 `initKeyboard()` 方法中，为导入功能添加快捷键（如 Ctrl+O）：

```javascript
// 导入
this.keyboardManager.register('Ctrl+o', () => {
    this.elements.importInput.click();
}, {
    description: '导入标注数据',
    preventDefault: true
});
```

---

## Self-Review

**1. Spec coverage:**
- ✅ 添加导入按钮到界面
- ✅ 实现 JSON 文件解析和验证
- ✅ 图片文件名匹配验证
- ✅ 剔除未匹配记录并提示用户
- ✅ 所有记录都匹配不到时直接报错
- ✅ 更新文件列表的已标注/未标注状态
- ✅ 刷新画布显示当前图片的标注

**2. Placeholder scan:**
- 无 TBD、TODO 等占位符
- 所有步骤包含完整代码
- 测试步骤包含具体场景

**3. Type consistency:**
- `handleImportJSON` 使用现有 `importFromJSON` 方法
- 使用现有的 `updateFileList`、`setAnnotations` 等 API
- 与现有代码风格保持一致

---

## 执行方式

**计划完成并保存到 `docs/superpowers/plans/2025-01-15-json-import.md`**

两个执行选项：

**1. Subagent-Driven（推荐）** - 我为每个任务分派独立的子代理，任务间自动审查，快速迭代

**2. Inline Execution** - 在当前会话中逐步执行，适合你想直接看到每一步执行过程

**选择哪种方式？**