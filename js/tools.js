/**
 * 标注工具基类和具体实现
 */

// 工具基类
class BaseTool {
    constructor(canvasManager, annotationManager) {
        this.canvasManager = canvasManager;
        this.annotationManager = annotationManager;
        this.isActive = false;
        this.name = 'base';
    }

    activate() {
        this.isActive = true;
    }

    deactivate() {
        this.isActive = false;
    }

    // 鼠标事件处理（子类重写）
    onMouseDown(e) {}
    onMouseMove(e) {}
    onMouseUp(e) {}
    onClick(e) {}
    onDoubleClick(e) {}
    onContextMenu(e) {}
}

// 点标注工具
class PointTool extends BaseTool {
    constructor(canvasManager, annotationManager) {
        super(canvasManager, annotationManager);
        this.name = 'point';
    }

    onClick(e) {
        if (!this.isActive) return;

        const coord = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        // 打开描述输入弹窗
        window.app.showDescriptionModal((description) => {
            if (description !== null) {
                this.annotationManager.addAnnotation('point', [coord], description);
                this.canvasManager.setAnnotations(this.annotationManager.getCurrentAnnotations());
                window.app.updateAnnotationList();
                window.app.updateStatusBar();
                window.app.updateFileList(); // 更新文件列表状态
            }
        });
    }
}

// 矩形标注工具
class RectTool extends BaseTool {
    constructor(canvasManager, annotationManager) {
        super(canvasManager, annotationManager);
        this.name = 'rect';
        this.isDrawing = false;
        this.startPoint = null;
    }

    activate() {
        super.activate();
        this.canvasManager.canvas.style.cursor = 'crosshair';
    }

    deactivate() {
        super.deactivate();
        this.canvasManager.canvas.style.cursor = 'default';
        this.cancelDrawing();
    }

    onMouseDown(e) {
        if (!this.isActive) return;

        this.isDrawing = true;
        this.startPoint = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);
    }

    onMouseMove(e) {
        if (!this.isActive || !this.isDrawing || !this.startPoint) return;

        const currentPoint = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        const rect = {
            x: Math.min(this.startPoint.x, currentPoint.x),
            y: Math.min(this.startPoint.y, currentPoint.y),
            width: Math.abs(currentPoint.x - this.startPoint.x),
            height: Math.abs(currentPoint.y - this.startPoint.y)
        };

        this.canvasManager.setTempRect(rect);
    }

    onMouseUp(e) {
        if (!this.isActive || !this.isDrawing || !this.startPoint) return;

        const endPoint = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        // 计算矩形
        const x1 = Math.min(this.startPoint.x, endPoint.x);
        const y1 = Math.min(this.startPoint.y, endPoint.y);
        const x2 = Math.max(this.startPoint.x, endPoint.x);
        const y2 = Math.max(this.startPoint.y, endPoint.y);

        // 过滤太小的矩形
        if (x2 - x1 < 5 || y2 - y1 < 5) {
            this.cancelDrawing();
            return;
        }

        const points = [
            { x: x1, y: y1 },
            { x: x2, y: y2 }
        ];

        // 清除临时矩形
        this.canvasManager.setTempRect(null);

        // 打开描述输入弹窗
        window.app.showDescriptionModal((description) => {
            if (description !== null) {
                this.annotationManager.addAnnotation('rect', points, description);
                this.canvasManager.setAnnotations(this.annotationManager.getCurrentAnnotations());
                window.app.updateAnnotationList();
                window.app.updateStatusBar();
                window.app.updateFileList(); // 更新文件列表状态
            }
        });

        this.isDrawing = false;
        this.startPoint = null;
    }

    cancelDrawing() {
        this.isDrawing = false;
        this.startPoint = null;
        this.canvasManager.setTempRect(null);
    }
}

// 四边形标注工具
class QuadTool extends BaseTool {
    constructor(canvasManager, annotationManager) {
        super(canvasManager, annotationManager);
        this.name = 'quad';
        this.points = [];
        this.isDrawing = false;
    }

    activate() {
        super.activate();
        this.canvasManager.canvas.style.cursor = 'crosshair';
    }

    deactivate() {
        super.deactivate();
        this.canvasManager.canvas.style.cursor = 'default';
        this.cancelDrawing();
    }

    onClick(e) {
        if (!this.isActive) return;

        e.preventDefault();

        const coord = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        if (!this.isDrawing) {
            // 开始新四边形（第一个点）
            this.isDrawing = true;
            this.points = [coord];
        } else {
            // 已有顶点，添加新点
            this.points.push(coord);

            // 如果已有3个顶点，第3个点确定后自动完成闭合（形成四边形）
            if (this.points.length >= 3) {
                this.finishPolygon();
                return;
            }
        }

        this.canvasManager.setTempPoints(this.points);
    }

    onMouseMove(e) {
        if (!this.isActive || !this.isDrawing) return;

        const currentPos = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        // 实时渲染，显示从最后一个点到鼠标位置的线段
        this.canvasManager.render();

        if (this.points.length > 0) {
            const lastPoint = this.points[this.points.length - 1];
            const lastCanvasPos = this.canvasManager.imageToCanvasCoord(lastPoint.x, lastPoint.y);
            const currentCanvasPos = this.canvasManager.imageToCanvasCoord(currentPos.x, currentPos.y);

            this.canvasManager.ctx.beginPath();
            this.canvasManager.ctx.moveTo(lastCanvasPos.x, lastCanvasPos.y);
            this.canvasManager.ctx.lineTo(currentCanvasPos.x, currentCanvasPos.y);
            this.canvasManager.ctx.strokeStyle = '#ffc107';
            this.canvasManager.ctx.lineWidth = 2;
            this.canvasManager.ctx.setLineDash([5, 5]);
            this.canvasManager.ctx.stroke();
            this.canvasManager.ctx.setLineDash([]);
        }
    }

    onContextMenu(e) {
        if (!this.isActive || !this.isDrawing) return;

        e.preventDefault();

        // 右键取消绘制
        this.cancelDrawing();
    }

    finishPolygon() {
        // 四边形需要恰好4个顶点
        if (this.points.length !== 4) return;

        // 复制点数组（四边形顶点按左上、右上、右下、左下顺序）
        const finalPoints = [...this.points];

        // 清除绘制状态
        this.isDrawing = false;
        this.points = [];
        this.canvasManager.setTempPoints([]);

        // 打开描述输入弹窗
        window.app.showDescriptionModal((description) => {
            if (description !== null) {
                this.annotationManager.addAnnotation('quad', finalPoints, description);
                this.canvasManager.setAnnotations(this.annotationManager.getCurrentAnnotations());
                window.app.updateAnnotationList();
                window.app.updateStatusBar();
                window.app.updateFileList(); // 更新文件列表以显示已处理状态
            }
        });
    }

    cancelDrawing() {
        this.isDrawing = false;
        this.points = [];
        this.canvasManager.setTempPoints([]);
        this.canvasManager.render();
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PointTool, RectTool, QuadTool };
}
