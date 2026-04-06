/**
 * 图片打标工具主应用
 */
class LabelApp {
    constructor() {
        // 初始化组件
        this.canvasManager = null;
        this.annotationManager = new AnnotationManager();
        this.keyboardManager = new KeyboardManager();

        // 工具实例
        this.tools = {};
        this.currentTool = null;

        // 状态
        this.images = []; // 图片文件列表
        this.currentImageIndex = -1;
        this.descriptionCallback = null;

        // DOM 元素缓存
        this.elements = {};

        // 初始化
        this.init();
    }

    /**
     * 初始化应用
     */
    init() {
        this.cacheElements();
        this.initCanvas();
        this.initTools();
        this.initKeyboard();
        this.bindEvents();
        this.updateUI();
    }

    /**
     * 缓存DOM元素
     */
    cacheElements() {
        this.elements = {
            // 按钮
            selectDirBtn: document.getElementById('selectDirBtn'),
            selectDirBtn2: document.getElementById('selectDirBtn2'),
            prevBtn: document.getElementById('prevBtn'),
            nextBtn: document.getElementById('nextBtn'),
            importBtn: document.getElementById('importBtn'),
            exportBtn: document.getElementById('exportBtn'),

            // 输入
            dirInput: document.getElementById('dirInput'),
            importInput: (() => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,application/json';
                input.style.display = 'none';
                document.body.appendChild(input);
                return input;
            })(),

            // 显示
            imageCounter: document.getElementById('imageCounter'),
            currentTool: document.getElementById('currentTool'),
            imageSize: document.getElementById('imageSize'),
            annotationCount: document.getElementById('annotationCount'),
            annotationList: document.getElementById('annotationList'),
            fileList: document.getElementById('fileList'),
            fileStats: document.getElementById('fileStats'),
            emptyState: document.getElementById('emptyState'),

            // 弹窗
            descModal: document.getElementById('descModal'),
            descInput: document.getElementById('descInput'),
            cancelDescBtn: document.getElementById('cancelDescBtn'),
            confirmDescBtn: document.getElementById('confirmDescBtn'),

            // 工具
            toolBtns: document.querySelectorAll('.tool-btn')
        };
    }

    /**
     * 初始化Canvas
     */
    initCanvas() {
        this.canvasManager = new CanvasManager('mainCanvas');

        // 绑定画布事件
        const canvas = this.canvasManager.canvas;
        canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        canvas.addEventListener('click', (e) => this.handleClick(e));
        canvas.addEventListener('dblclick', (e) => this.handleDoubleClick(e));
        canvas.addEventListener('contextmenu', (e) => this.handleContextMenu(e));
    }

    /**
     * 初始化工具
     */
    initTools() {
        this.tools = {
            select: new SelectTool(this.canvasManager, this.annotationManager),
            point: new PointTool(this.canvasManager, this.annotationManager),
            rect: new RectTool(this.canvasManager, this.annotationManager),
            quad: new QuadTool(this.canvasManager, this.annotationManager)
        };

        // 默认选择点工具
        this.setTool('point');
    }

    /**
     * 初始化键盘快捷键
     */
    initKeyboard() {
        // 工具切换
        this.keyboardManager.register('q', () => this.setTool('select'), {
            description: '切换到选择工具'
        });
        this.keyboardManager.register('1', () => this.setTool('point'), {
            description: '切换到点标注工具'
        });
        this.keyboardManager.register('2', () => this.setTool('rect'), {
            description: '切换到矩形标注工具'
        });
        this.keyboardManager.register('3', () => this.setTool('quad'), {
            description: '切换到四边形标注工具'
        });

        // 图片切换（使用 PageUp/PageDown，保留方向键用于微调）
        this.keyboardManager.register('PageUp', () => this.prevImage(), {
            description: '上一张图片',
            preventDefault: true
        });
        this.keyboardManager.register('PageDown', () => this.nextImage(), {
            description: '下一张图片',
            preventDefault: true
        });

        // 方向键微调（仅在选中标注时有效）
        this.keyboardManager.register('Up', (e) => this.nudgeSelectedAnnotation(0, -1, e), {
            description: '向上微调选中标注',
            preventDefault: true
        });
        this.keyboardManager.register('Down', (e) => this.nudgeSelectedAnnotation(0, 1, e), {
            description: '向下微调选中标注',
            preventDefault: true
        });
        this.keyboardManager.register('Left', (e) => this.nudgeSelectedAnnotation(-1, 0, e), {
            description: '向左微调选中标注',
            preventDefault: true
        });
        this.keyboardManager.register('Right', (e) => this.nudgeSelectedAnnotation(1, 0, e), {
            description: '向右微调选中标注',
            preventDefault: true
        });

        // 删除
        this.keyboardManager.register('Delete', () => this.deleteSelectedAnnotation(), {
            description: '删除选中的标注'
        });
        this.keyboardManager.register('Backspace', () => this.deleteSelectedAnnotation(), {
            description: '删除选中的标注'
        });

        // ESC
        this.keyboardManager.register('Escape', () => {
            // 取消当前操作
            if (this.currentTool === 'quad' && this.tools.quad.isDrawing) {
                this.tools.quad.cancelDrawing();
            }
            // 如果选择工具中有选中的标注，取消选择
            if (this.currentTool === 'select' && this.tools.select) {
                this.tools.select.setSelectedAnnotation(null);
            }
            this.annotationManager.selectAnnotation(null);
            this.canvasManager.setSelectedAnnotation(null);
            this.updateAnnotationList();
        }, {
            description: '取消当前操作'
        });

        // 导出
        this.keyboardManager.register('Ctrl+s', () => {
            this.exportAnnotations();
        }, {
            description: '导出标注数据',
            preventDefault: true
        });
    }

    /**
     * 绑定UI事件
     */
    bindEvents() {
        const { elements } = this;

        // 选择目录
        elements.selectDirBtn.addEventListener('click', () => elements.dirInput.click());
        elements.selectDirBtn2.addEventListener('click', () => elements.dirInput.click());
        elements.dirInput.addEventListener('change', (e) => this.handleDirectorySelect(e));

        // 图片切换
        elements.prevBtn.addEventListener('click', () => this.prevImage());
        elements.nextBtn.addEventListener('click', () => this.nextImage());

        // 导入
        elements.importBtn.addEventListener('click', () => elements.importInput.click());
        elements.importInput.addEventListener('change', (e) => this.handleImportJSON(e));

        // 导出
        elements.exportBtn.addEventListener('click', () => this.exportAnnotations());

        // 工具选择
        elements.toolBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const toolName = btn.dataset.tool;
                this.setTool(toolName);
            });
        });

        // 弹窗事件
        elements.cancelDescBtn.addEventListener('click', () => this.closeDescriptionModal(null));
        elements.confirmDescBtn.addEventListener('click', () => {
            const value = elements.descInput.value.trim();
            this.closeDescriptionModal(value);
        });
        elements.descInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const value = elements.descInput.value.trim();
                this.closeDescriptionModal(value);
            }
        });

        // 点击弹窗背景关闭
        elements.descModal.addEventListener('click', (e) => {
            if (e.target === elements.descModal) {
                this.closeDescriptionModal(null);
            }
        });

        // 阻止拖拽打开文件
        document.addEventListener('dragover', (e) => e.preventDefault());
        document.addEventListener('drop', (e) => e.preventDefault());

        // 窗口大小变化
        window.addEventListener('resize', () => {
            if (this.canvasManager) {
                this.canvasManager.handleResize();
            }
        });
    }

    /**
     * 处理鼠标事件（转发给当前工具）
     */
    handleMouseDown(e) {
        if (this.tools[this.currentTool]) {
            this.tools[this.currentTool].onMouseDown(e);
        }
    }

    handleMouseMove(e) {
        if (this.tools[this.currentTool]) {
            this.tools[this.currentTool].onMouseMove(e);
        }
    }

    handleMouseUp(e) {
        if (this.tools[this.currentTool]) {
            this.tools[this.currentTool].onMouseUp(e);
        }
    }

    handleClick(e) {
        if (this.tools[this.currentTool]) {
            this.tools[this.currentTool].onClick(e);
        }
    }

    handleDoubleClick(e) {
        if (this.tools[this.currentTool]) {
            this.tools[this.currentTool].onDoubleClick(e);
        }
    }

    handleContextMenu(e) {
        if (this.tools[this.currentTool]) {
            this.tools[this.currentTool].onContextMenu(e);
        }
    }

    // ==================== 业务逻辑方法 ====================

    /**
     * 处理目录选择
     * @param {Event} e
     */
    handleDirectorySelect(e) {
        const files = Array.from(e.target.files);

        // 过滤图片文件
        const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
        this.images = files.filter(file => {
            const ext = '.' + file.name.split('.').pop().toLowerCase();
            return imageExtensions.includes(ext);
        }).sort((a, b) => a.name.localeCompare(b.name));

        if (this.images.length === 0) {
            alert('未找到图片文件');
            return;
        }

        // 加载第一张图片
        this.currentImageIndex = 0;
        this.loadCurrentImage();

        // 更新文件列表（在加载图片后，统计数据才能正确显示）
        this.updateFileList();
    }

    /**
     * 加载当前图片
     */
    async loadCurrentImage() {
        if (this.currentImageIndex < 0 || this.currentImageIndex >= this.images.length) {
            return;
        }

        const imageFile = this.images[this.currentImageIndex];

        try {
            // 加载图片到画布
            const img = await this.canvasManager.loadImage(imageFile);

            // 将 Image 对象保存到 file 对象中，供导出时使用
            imageFile._image = img;

            // 设置当前图片的标注数据
            this.annotationManager.setCurrentImage(imageFile.name);
            this.canvasManager.setAnnotations(this.annotationManager.getCurrentAnnotations());

            // 更新UI
            this.updateUI();
            this.updateAnnotationList();

            // 隐藏空状态
            this.elements.emptyState.classList.add('hidden');

        } catch (error) {
            console.error('加载图片失败:', error);
            alert('加载图片失败: ' + imageFile.name);
        }
    }

    /**
     * 上一张图片
     */
    prevImage() {
        if (this.currentImageIndex > 0) {
            this.currentImageIndex--;
            this.loadCurrentImage();
        }
    }

    /**
     * 下一张图片
     */
    nextImage() {
        if (this.currentImageIndex < this.images.length - 1) {
            this.currentImageIndex++;
            this.loadCurrentImage();
        }
    }

    /**
     * 设置当前工具
     * @param {string} toolName
     */
    setTool(toolName) {
        if (this.tools[toolName]) {
            // 停用旧工具
            if (this.tools[this.currentTool]) {
                this.tools[this.currentTool].deactivate();
            }

            // 如果从选择工具切换到其他工具，清除选择状态
            if (this.currentTool === 'select' && toolName !== 'select') {
                this.annotationManager.selectAnnotation(null);
                this.canvasManager.setSelectedAnnotation(null);
                this.updateAnnotationList();
            }

            // 激活新工具
            this.currentTool = toolName;
            this.tools[toolName].activate();

            // 更新UI
            this.elements.toolBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tool === toolName);
            });

            // 更新状态栏
            const toolNames = {
                select: '选择工具',
                point: '点标注',
                rect: '矩形标注',
                quad: '四边形标注'
            };
            this.elements.currentTool.textContent = `当前工具: ${toolNames[toolName]}`;
        }
    }

    /**
     * 显示描述输入弹窗
     * @param {Function} callback
     */
    showDescriptionModal(callback) {
        this.descriptionCallback = callback;
        this.elements.descInput.value = '';
        this.elements.descModal.style.display = 'flex';
        this.elements.descInput.focus();
    }

    /**
     * 关闭描述输入弹窗
     * @param {string|null} value
     */
    closeDescriptionModal(value) {
        this.elements.descModal.style.display = 'none';
        if (this.descriptionCallback) {
            this.descriptionCallback(value);
            this.descriptionCallback = null;
        }
    }

    /**
     * 更新文件列表UI
     */
    updateFileList() {
        const listEl = this.elements.fileList;
        const statsEl = this.elements.fileStats;

        if (this.images.length === 0) {
            listEl.innerHTML = '<p class="empty-tip">请选择目录加载图片</p>';
            statsEl.textContent = '(0/0)';
            return;
        }

        // 统计已处理文件数
        const processedCount = this.images.filter(img => {
            const annotations = this.annotationManager.getAnnotationsForImage(img.name);
            return annotations.length > 0;
        }).length;

        statsEl.textContent = `(${processedCount}/${this.images.length})`;

        listEl.innerHTML = this.images.map((img, index) => {
            const isCurrent = index === this.currentImageIndex;
            const annotations = this.annotationManager.getAnnotationsForImage(img.name);
            const hasAnnotations = annotations.length > 0;

            const currentClass = isCurrent ? 'current' : '';
            const statusIcon = hasAnnotations ? '✅' : '⚪';
            const statusClass = hasAnnotations ? 'processed' : 'unprocessed';

            return `
                <div class="file-item ${currentClass}" data-index="${index}" title="${this.escapeHtml(img.name)}">
                    <span class="status-icon ${statusClass}">${statusIcon}</span>
                    <span class="filename">${this.escapeHtml(img.name)}</span>
                </div>
            `;
        }).join('');

        // 绑定点击事件
        listEl.querySelectorAll('.file-item').forEach(item => {
            item.addEventListener('click', () => {
                const index = parseInt(item.dataset.index);
                this.currentImageIndex = index;
                this.loadCurrentImage();
            });
        });
    }

    /**
     * 更新标注列表UI
     */
    updateAnnotationList() {
        const annotations = this.annotationManager.getCurrentAnnotations();
        const listEl = this.elements.annotationList;

        if (annotations.length === 0) {
            listEl.innerHTML = '<p class="empty-tip">暂无标注</p>';
            return;
        }

        listEl.innerHTML = annotations.map(ann => {
            const typeIcons = {
                point: '📍',
                rect: '▭',
                quad: '▱'
            };

            const selectedClass = ann.id === this.annotationManager.selectedAnnotationId ? 'selected' : '';
            const desc = ann.description || '(无描述)';

            return `
                <div class="annotation-item ${selectedClass}" data-id="${ann.id}">
                    <span class="type-icon">${typeIcons[ann.type]}</span>
                    <div class="info">
                        <div class="description">${this.escapeHtml(desc)}</div>
                    </div>
                    <button class="delete-btn" title="删除">✕</button>
                </div>
            `;
        }).join('');

        // 绑定事件
        listEl.querySelectorAll('.annotation-item').forEach(item => {
            const id = item.dataset.id;

            // 点击选中并切换到选择工具
            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('delete-btn')) return;

                // 切换到选择工具
                this.setTool('select');

                // 选中标注
                this.selectAnnotation(id);

                // 如果选择工具已初始化，设置选中状态
                if (this.tools.select) {
                    const annotation = this.annotationManager.getSelectedAnnotation();
                    if (annotation) {
                        this.tools.select.setSelectedAnnotation(annotation);
                    }
                }
            });

            // 双击编辑描述
            item.addEventListener('dblclick', (e) => {
                if (e.target.classList.contains('delete-btn')) return;
                this.editAnnotationDescription(id);
            });

            // 删除按钮
            item.querySelector('.delete-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteAnnotationById(id);
            });
        });
    }

    /**
     * 编辑标注描述
     * @param {string} id
     */
    editAnnotationDescription(id) {
        const annotations = this.annotationManager.getCurrentAnnotations();
        const annotation = annotations.find(a => a.id === id);
        if (!annotation) return;

        // 显示编辑弹窗，预填充当前描述
        this.showDescriptionModal((newDescription) => {
            if (newDescription !== null) {
                // 更新标注描述
                this.annotationManager.updateAnnotationDescription(id, newDescription);
                // 刷新UI
                this.updateAnnotationList();
                this.canvasManager.render();
            }
        });

        // 预填充当前描述到输入框
        this.elements.descInput.value = annotation.description || '';
        this.elements.descInput.focus();
    }

    /**
     * 编辑标注描述
     * @param {string} id
     */
    editAnnotationDescription(id) {
        const annotations = this.annotationManager.getCurrentAnnotations();
        const annotation = annotations.find(a => a.id === id);
        if (!annotation) return;

        // 显示编辑弹窗，预填充当前描述
        this.showDescriptionModal((newDescription) => {
            if (newDescription !== null) {
                // 更新标注描述
                this.annotationManager.updateAnnotationDescription(id, newDescription);
                // 刷新UI
                this.updateAnnotationList();
                this.canvasManager.render();
            }
        });

        // 预填充当前描述到输入框
        this.elements.descInput.value = annotation.description || '';
        this.elements.descInput.focus();
    }

    /**
     * 选中标注
     * @param {string} id
     */
    selectAnnotation(id) {
        this.annotationManager.selectAnnotation(id);
        this.canvasManager.setSelectedAnnotation(id);
        this.updateAnnotationList();
    }

    /**
     * 删除指定标注
     * @param {string} id
     */
    deleteAnnotationById(id) {
        if (confirm('确定要删除这个标注吗？')) {
            this.annotationManager.deleteAnnotation(id);
            this.canvasManager.setAnnotations(this.annotationManager.getCurrentAnnotations());
            this.updateAnnotationList();
            this.updateStatusBar();
            this.updateFileList(); // 更新文件列表以反映已处理状态变化
        }
    }

    /**
     * 删除选中的标注
     */
    deleteSelectedAnnotation() {
        const selected = this.annotationManager.getSelectedAnnotation();
        if (selected) {
            this.deleteAnnotationById(selected.id);
        }
    }

    /**
     * 微调选中标注的位置（方向键）
     * @param {number} dx - X方向偏移（-1, 0, 1）
     * @param {number} dy - Y方向偏移（-1, 0, 1）
     * @param {KeyboardEvent} e - 键盘事件
     */
    nudgeSelectedAnnotation(dx, dy, e) {
        // 只有当选择工具激活且存在选中标注时才处理
        if (this.currentTool !== 'select') {
            // 如果不是选择工具，则不拦截方向键事件
            return;
        }

        const selected = this.annotationManager.getSelectedAnnotation();
        if (!selected) {
            // 没有选中标注，不拦截方向键事件
            return;
        }

        // 阻止默认行为（防止页面滚动）
        if (e) {
            e.preventDefault();
        }

        // 应用微调偏移
        const step = 1; // 每次移动1像素
        const moveX = dx * step;
        const moveY = dy * step;

        // 更新所有顶点位置
        selected.points.forEach(point => {
            point.x += moveX;
            point.y += moveY;
        });

        // 更新画布显示
        this.canvasManager.render();

        // 更新状态栏显示微调信息
        const statusEl = document.getElementById('currentTool');
        if (statusEl) {
            statusEl.textContent = `微调: ${moveX > 0 ? '+' : ''}${moveX}px, ${moveY > 0 ? '+' : ''}${moveY}px`;
        }

        // 延迟恢复状态栏（500ms后）
        setTimeout(() => {
            this.updateStatusBar();
            const toolNames = {
                select: '选择工具',
                point: '点标注',
                rect: '矩形标注',
                quad: '四边形标注'
            };
            if (statusEl) {
                statusEl.textContent = `当前工具: ${toolNames[this.currentTool] || this.currentTool}`;
            }
        }, 500);
    }

    /**
     * 更新状态栏
     */
    updateStatusBar() {
        const annotations = this.annotationManager.getCurrentAnnotations();
        this.elements.annotationCount.textContent = `标注数量: ${annotations.length}`;

        if (this.canvasManager.currentImage) {
            this.elements.imageSize.textContent =
                `${this.canvasManager.currentImage.width} x ${this.canvasManager.currentImage.height}`;
        } else {
            this.elements.imageSize.textContent = '';
        }
    }

    /**
     * 更新UI
     */
    updateUI() {
        // 更新图片计数
        this.elements.imageCounter.textContent =
            this.images.length > 0
                ? `${this.currentImageIndex + 1}/${this.images.length}`
                : '0/0';

        // 更新按钮状态
        this.elements.prevBtn.disabled = this.currentImageIndex <= 0;
        this.elements.nextBtn.disabled = this.currentImageIndex >= this.images.length - 1;

        // 更新文件列表
        this.updateFileList();

        // 更新空状态
        if (this.images.length > 0) {
            this.elements.emptyState.classList.add('hidden');
        }
    }

    /**
     * 导出标注数据
     */
    async exportAnnotations() {
        // 收集所有图片的尺寸信息
        const imageSizes = {};
        // 遍历所有已加载图片的标注数据，获取对应的图片尺寸
        this.annotationManager.annotations.forEach((_, imageName) => {
            // 在已加载的图片列表中查找该图片
            const imageFile = this.images.find(img => img.name === imageName);
            if (imageFile && imageFile._image) {
                imageSizes[imageName] = {
                    width: imageFile._image.width,
                    height: imageFile._image.height
                };
            }
        });
        // 如果没有找到任何图片尺寸，使用当前图片的尺寸
        if (Object.keys(imageSizes).length === 0 && this.canvasManager.currentImage) {
            imageSizes[this.canvasManager.currentImage.name] = {
                width: this.canvasManager.currentImage.width,
                height: this.canvasManager.currentImage.height
            };
        }

        const data = this.annotationManager.exportToJSON(imageSizes);

        // 检查是否有数据
        const hasData = Object.keys(data).length > 0;
        if (!hasData) {
            alert('没有标注数据可导出');
            return;
        }

        // 准备JSON内容
        const jsonStr = JSON.stringify(data, null, 2);

        // 尝试使用 File System Access API 直接保存到图片目录
        if ('showSaveFilePicker' in window && this.images.length > 0) {
            try {
                // 尝试从当前图片获取目录句柄
                const currentImageFile = this.images[this.currentImageIndex];
                let dirHandle = null;

                // 如果当前图片有目录句柄，使用它
                if (currentImageFile?._handle) {
                    try {
                        dirHandle = await currentImageFile._handle.getParent();
                    } catch (e) {
                        // 忽略错误
                    }
                }

                // 如果没有获取到目录，尝试从第一张图片获取
                if (!dirHandle && this.images[0]?._handle) {
                    try {
                        dirHandle = await this.images[0]._handle.getParent();
                    } catch (e) {
                        // 忽略错误
                    }
                }

                if (dirHandle) {
                    // 直接保存到图片目录
                    const fileName = `annotations_${new Date().toISOString().slice(0, 10)}.json`;
                    const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
                    const writable = await fileHandle.createWritable();
                    await writable.write(jsonStr);
                    await writable.close();

                    alert(`标注数据已导出到: ${fileName}`);
                    return;
                }
            } catch (err) {
                if (err.name === 'AbortError') {
                    return;
                }
                console.error('直接保存失败:', err);
                // 降级到文件选择器
            }
        }

        // 降级方案：使用文件选择器让用户选择保存位置
        if ('showSaveFilePicker' in window) {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName: `annotations_${new Date().toISOString().slice(0, 10)}.json`,
                    types: [{
                        description: 'JSON 文件',
                        accept: { 'application/json': ['.json'] }
                    }]
                });

                const writable = await handle.createWritable();
                await writable.write(jsonStr);
                await writable.close();

                alert('标注数据已导出');
                return;
            } catch (err) {
                if (err.name === 'AbortError') {
                    return;
                }
                console.error('保存文件失败:', err);
            }
        }

        // 最终降级方案：传统下载方式
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `annotations_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        alert('标注数据已导出');
    }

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

    /**
     * 转义HTML特殊字符
     * @param {string} text
     * @returns {string}
     */
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * 销毁应用
     */
    destroy() {
        this.keyboardManager.destroy();
        this.canvasManager.destroy();
    }
}

// 全局应用实例
let app = null;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    app = new LabelApp();
    window.app = app; // 暴露到全局以便调试
});

// 页面卸载时清理
window.addEventListener('beforeunload', () => {
    if (app) {
        app.destroy();
    }
});
