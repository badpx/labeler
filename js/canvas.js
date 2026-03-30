/**
 * Canvas管理器
 * 负责图片加载、渲染、坐标转换
 */
class CanvasManager {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.currentImage = null;
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.annotations = [];
        this.selectedAnnotationId = null;
        this.tempPoints = []; // 临时点（用于四边形绘制）
        this.tempRect = null; // 临时矩形（拖拽绘制时）

        // 新增：用户缩放和平移状态
        this.userScale = 1;           // 用户缩放比例 (0.5 - 4)
        this.panX = 0;                // 水平平移偏移（像素）
        this.panY = 0;                // 垂直平移偏移（像素）
        this.isPanning = false;       // 是否正在平移拖拽中
        this.panStartX = 0;           // 拖拽开始时的鼠标 X
        this.panStartY = 0;           // 拖拽开始时的鼠标 Y
        this.panStartOffsetX = 0;     // 拖拽开始时的 panX
        this.panStartOffsetY = 0;     // 拖拽开始时的 panY

        // 缩放控制回调
        this.onZoomChange = null;

        // 绑定事件
        this.handleResize = this.handleResize.bind(this);
        window.addEventListener('resize', this.handleResize);
    }

    /**
     * 加载图片
     * @param {File} file - 图片文件
     * @returns {Promise}
     */
    loadImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    this.currentImage = img;
                    this.fitImageToCanvas();
                    this.render();
                    resolve(img);
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    /**
     * 调整图片以适应画布
     */
    fitImageToCanvas() {
        if (!this.currentImage) return;

        const container = this.canvas.parentElement;
        const containerWidth = container.clientWidth - 40; // 留边距
        const containerHeight = container.clientHeight - 40;

        const imgWidth = this.currentImage.width;
        const imgHeight = this.currentImage.height;

        // 计算缩放比例，保持纵横比
        const scaleX = containerWidth / imgWidth;
        const scaleY = containerHeight / imgHeight;
        this.scale = Math.min(scaleX, scaleY, 1); // 最大为1（原尺寸）

        // 计算居中偏移
        this.canvas.width = imgWidth * this.scale;
        this.canvas.height = imgHeight * this.scale;

        // 垂直居中偏移，水平居中由 CSS flex 布局处理
        this.offsetY = (container.clientHeight - this.canvas.height) / 2;
        this.canvas.style.marginTop = this.offsetY + 'px';
        // marginLeft 由 CSS justify-content: center 处理
    }

    /**
     * 屏幕坐标转图片坐标
     * @param {number} screenX
     * @param {number} screenY
     * @returns {Object} {x, y}
     */
    screenToImageCoord(screenX, screenY) {
        const rect = this.canvas.getBoundingClientRect();
        const canvasX = screenX - rect.left;
        const canvasY = screenY - rect.top;

        // 考虑平移偏移
        const adjustedX = canvasX - this.panX;
        const adjustedY = canvasY - this.panY;

        // 转换为图片坐标
        const totalScale = this.scale * this.userScale;

        return {
            x: Math.round(adjustedX / totalScale),
            y: Math.round(adjustedY / totalScale)
        };
    }

    /**
     * 图片坐标转画布坐标
     * @param {number} imgX
     * @param {number} imgY
     * @returns {Object} {x, y}
     */
    imageToCanvasCoord(imgX, imgY) {
        const totalScale = this.scale * this.userScale;

        return {
            x: imgX * totalScale + this.panX,
            y: imgY * totalScale + this.panY
        };
    }

    /**
     * 设置标注数据
     * @param {Array} annotations
     */
    setAnnotations(annotations) {
        this.annotations = annotations || [];
        this.render();
    }

    /**
     * 设置临时点（用于四边形绘制）
     * @param {Array} points
     */
    setTempPoints(points) {
        this.tempPoints = points || [];
        this.render();
    }

    /**
     * 设置临时矩形
     * @param {Object} rect
     */
    setTempRect(rect) {
        this.tempRect = rect;
        this.render();
    }

    /**
     * 设置选中的标注
     * @param {string} id
     */
    setSelectedAnnotation(id) {
        this.selectedAnnotationId = id;
        this.render();
    }

    /**
     * 渲染画布
     */
    render() {
        // 清空画布
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 保存上下文状态
        this.ctx.save();

        // 应用平移
        this.ctx.translate(this.panX, this.panY);

        // 绘制图片（考虑 userScale）
        if (this.currentImage) {
            const totalScale = this.scale * this.userScale;
            const drawWidth = this.currentImage.width * totalScale;
            const drawHeight = this.currentImage.height * totalScale;

            this.ctx.drawImage(
                this.currentImage,
                0, 0,
                drawWidth,
                drawHeight
            );
        }

        // 绘制已有标注
        this.annotations.forEach(annotation => {
            this.drawAnnotation(annotation, annotation.id === this.selectedAnnotationId);
        });

        // 绘制临时矩形（拖拽中）
        if (this.tempRect) {
            this.drawRect(this.tempRect, true);
        }

        // 绘制临时点（四边形绘制中）
        if (this.tempPoints.length > 0) {
            // 绘制已放置的点
            this.tempPoints.forEach((point, index) => {
                const canvasPos = this.imageToCanvasCoord(point.x, point.y);
                this.drawPoint(canvasPos.x, canvasPos.y, '#ffc107', true);

                // 绘制线段连接点
                if (index > 0) {
                    const prevPos = this.imageToCanvasCoord(
                        this.tempPoints[index - 1].x,
                        this.tempPoints[index - 1].y
                    );
                    this.ctx.beginPath();
                    this.ctx.moveTo(prevPos.x, prevPos.y);
                    this.ctx.lineTo(canvasPos.x, canvasPos.y);
                    this.ctx.strokeStyle = '#ffc107';
                    this.ctx.lineWidth = 2;
                    this.ctx.stroke();
                }
            });
        }

        // 恢复上下文状态
        this.ctx.restore();
    }

    /**
     * 绘制单个标注
     * @param {Object} annotation
     * @param {boolean} isSelected
     */
    drawAnnotation(annotation, isSelected) {
        const color = isSelected ? '#00d4ff' : '#007acc';

        switch (annotation.type) {
            case 'point':
                if (annotation.points.length > 0) {
                    const pos = this.imageToCanvasCoord(
                        annotation.points[0].x,
                        annotation.points[0].y
                    );
                    this.drawPoint(pos.x, pos.y, color, isSelected);
                }
                break;

            case 'rect':
                if (annotation.points.length >= 2) {
                    const rect = {
                        x: annotation.points[0].x,
                        y: annotation.points[0].y,
                        width: annotation.points[1].x - annotation.points[0].x,
                        height: annotation.points[1].y - annotation.points[0].y
                    };
                    this.drawRect(rect, false, color, isSelected);
                    // 绘制顶点手柄
                    if (isSelected) {
                        annotation.points.forEach((point, index) => {
                            const pos = this.imageToCanvasCoord(point.x, point.y);
                            this.drawVertexHandle(pos.x, pos.y, color, index);
                        });
                    }
                }
                break;

            case 'quad':
                if (annotation.points.length >= 3) {
                    this.drawPolygon(annotation.points, color, isSelected);
                    // 绘制顶点手柄
                    if (isSelected) {
                        annotation.points.forEach((point, index) => {
                            const pos = this.imageToCanvasCoord(point.x, point.y);
                            this.drawVertexHandle(pos.x, pos.y, color, index);
                        });
                    }
                }
                break;
        }
    }

    /**
     * 绘制点
     * @param {number} x
     * @param {number} y
     * @param {string} color
     * @param {boolean} highlight
     */
    drawPoint(x, y, color, highlight = false) {
        const radius = highlight ? 8 : 6;

        // 外圈
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fillStyle = color;
        this.ctx.fill();

        // 内圈（白色）
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius / 2, 0, Math.PI * 2);
        this.ctx.fillStyle = 'white';
        this.ctx.fill();
    }

    /**
     * 绘制顶点手柄（用于编辑）
     * @param {number} x - 画布X坐标
     * @param {number} y - 画布Y坐标
     * @param {string} color - 颜色
     * @param {number} index - 顶点索引
     */
    drawVertexHandle(x, y, color, index) {
        const size = 10;

        // 绘制方形手柄
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x - size/2, y - size/2, size, size);

        // 绘制白色边框
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x - size/2, y - size/2, size, size);

        // 绘制顶点索引数字
        this.ctx.fillStyle = 'white';
        this.ctx.font = 'bold 10px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText((index + 1).toString(), x, y);
    }

    /**
     * 绘制矩形
     * @param {Object} rect
     * @param {boolean} isTemp
     * @param {string} color
     * @param {boolean} highlight
     */
    drawRect(rect, isTemp = false, color = '#007acc', highlight = false) {
        const canvasPos = this.imageToCanvasCoord(rect.x, rect.y);
        const canvasWidth = rect.width * this.scale;
        const canvasHeight = rect.height * this.scale;

        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = highlight ? 3 : 2;

        if (isTemp) {
            this.ctx.setLineDash([5, 5]);
        } else {
            this.ctx.setLineDash([]);
        }

        this.ctx.strokeRect(canvasPos.x, canvasPos.y, canvasWidth, canvasHeight);

        // 填充半透明背景
        this.ctx.fillStyle = color + '20'; // 添加透明度
        this.ctx.fillRect(canvasPos.x, canvasPos.y, canvasWidth, canvasHeight);

        this.ctx.setLineDash([]);
    }

    /**
     * 绘制四边形
     * @param {Array} points
     * @param {string} color
     * @param {boolean} highlight
     */
    drawPolygon(points, color = '#007acc', highlight = false) {
        if (points.length < 3) return;

        this.ctx.beginPath();

        const startPos = this.imageToCanvasCoord(points[0].x, points[0].y);
        this.ctx.moveTo(startPos.x, startPos.y);

        for (let i = 1; i < points.length; i++) {
            const pos = this.imageToCanvasCoord(points[i].x, points[i].y);
            this.ctx.lineTo(pos.x, pos.y);
        }

        this.ctx.closePath();

        // 填充
        this.ctx.fillStyle = color + '20';
        this.ctx.fill();

        // 描边
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = highlight ? 3 : 2;
        this.ctx.stroke();

        // 绘制顶点
        points.forEach(point => {
            const pos = this.imageToCanvasCoord(point.x, point.y);
            this.drawPoint(pos.x, pos.y, color, highlight);
        });
    }

    /**
     * 清除画布
     */
    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.currentImage = null;
        this.annotations = [];
        this.render();
    }

    /**
     * 处理窗口大小变化
     */
    handleResize() {
        if (this.currentImage) {
            this.fitImageToCanvas();
            this.render();
        }
    }

    /**
     * 限制平移范围，确保图片至少部分可见
     */
    clampPan() {
        if (!this.currentImage) return;

        const totalScale = this.scale * this.userScale;
        const imgWidth = this.currentImage.width * totalScale;
        const imgHeight = this.currentImage.height * totalScale;

        // 允许图片有部分在视口外，但至少保留 100px 可见
        const minVisible = 100;

        this.panX = Math.max(-imgWidth + minVisible, Math.min(this.canvas.width - minVisible, this.panX));
        this.panY = Math.max(-imgHeight + minVisible, Math.min(this.canvas.height - minVisible, this.panY));
    }

    /**
     * 以指定点为中心进行缩放
     * @param {number} newScale 新的缩放比例
     * @param {number} centerX 缩放中心 X（画布坐标）
     * @param {number} centerY 缩放中心 Y（画布坐标）
     */
    zoomTo(newScale, centerX, centerY) {
        // 限制缩放范围
        newScale = Math.max(0.5, Math.min(4, newScale));

        if (Math.abs(newScale - this.userScale) < 0.001) return;

        // 计算缩放中心在当前图片上的位置
        const totalScaleOld = this.scale * this.userScale;
        const imgX = (centerX - this.panX) / totalScaleOld;
        const imgY = (centerY - this.panY) / totalScaleOld;

        // 更新缩放比例
        this.userScale = newScale;

        // 调整 pan 值，使缩放中心保持在原位
        const totalScaleNew = this.scale * this.userScale;
        this.panX = centerX - imgX * totalScaleNew;
        this.panY = centerY - imgY * totalScaleNew;

        // 限制平移范围
        this.clampPan();

        // 触发回调通知 UI 更新
        if (this.onZoomChange) {
            this.onZoomChange(this.userScale);
        }

        this.render();
    }

    /**
     * 重置缩放到 1x
     */
    resetZoom() {
        this.userScale = 1;
        this.panX = 0;
        this.panY = 0;

        if (this.onZoomChange) {
            this.onZoomChange(this.userScale);
        }

        this.render();
    }

    /**
     * 适应画布
     */
    fitToCanvas() {
        this.userScale = 1;
        this.panX = 0;
        this.panY = 0;
        this.fitImageToCanvas();

        if (this.onZoomChange) {
            this.onZoomChange(this.userScale);
        }

        this.render();
    }

    /**
     * 开始拖拽平移
     */
    startPan(startX, startY) {
        this.isPanning = true;
        this.panStartX = startX;
        this.panStartY = startY;
        this.panStartOffsetX = this.panX;
        this.panStartOffsetY = this.panY;
        this.canvas.style.cursor = 'grabbing';
    }

    /**
     * 更新拖拽平移
     */
    updatePan(currentX, currentY) {
        if (!this.isPanning) return;

        const dx = currentX - this.panStartX;
        const dy = currentY - this.panStartY;

        this.panX = this.panStartOffsetX + dx;
        this.panY = this.panStartOffsetY + dy;

        this.clampPan();
        this.render();
    }

    /**
     * 结束拖拽平移
     */
    endPan() {
        this.isPanning = false;
        this.canvas.style.cursor = 'default';
    }

    /**
     * 销毁
     */
    destroy() {
        window.removeEventListener('resize', this.handleResize);
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CanvasManager;
}
