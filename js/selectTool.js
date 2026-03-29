/**
 * 选择工具 - 用于选择和编辑已有标注
 */
class SelectTool extends BaseTool {
    constructor(canvasManager, annotationManager) {
        super(canvasManager, annotationManager);
        this.name = 'select';

        // 拖拽状态
        this.isDragging = false;
        this.dragType = null;
        this.dragStartPos = null;
        this.dragStartAnnotation = null;
        this.selectedVertexIndex = -1;

        // 选中状态
        this.selectedAnnotationId = null;

        // 手柄大小
        this.handleSize = 8;
    }

    activate() {
        super.activate();
        this.canvasManager.canvas.style.cursor = 'default';
    }

    deactivate() {
        super.deactivate();
        this.canvasManager.canvas.style.cursor = 'default';
        this.cancelDrag();
        // 清除选择状态
        this.selectedAnnotationId = null;
    }

    /**
     * 获取当前选中的标注
     */
    getSelectedAnnotation() {
        if (!this.selectedAnnotationId) return null;
        const annotations = this.annotationManager.getCurrentAnnotations();
        return annotations.find(a => a.id === this.selectedAnnotationId) || null;
    }

    /**
     * 设置选中的标注
     */
    setSelectedAnnotation(annotation) {
        if (annotation) {
            this.selectedAnnotationId = annotation.id;
            this.annotationManager.selectAnnotation(annotation.id);
            this.canvasManager.setSelectedAnnotation(annotation.id);
        } else {
            this.selectedAnnotationId = null;
            this.annotationManager.selectAnnotation(null);
            this.canvasManager.setSelectedAnnotation(null);
        }

        // 更新UI
        if (window.app) {
            window.app.updateAnnotationList();
        }

        // 重绘以显示选中状态
        this.canvasManager.render();
    }

    /**
     * 查找点击位置下的标注
     */
    findAnnotationAtPoint(point) {
        const annotations = this.annotationManager.getCurrentAnnotations();
        const hits = [];

        for (const annotation of annotations) {
            if (this.pointInAnnotation(point, annotation)) {
                hits.push(annotation);
            }
        }

        // 返回面积最小的（最内层）
        if (hits.length === 0) return null;
        if (hits.length === 1) return hits[0];

        // 计算面积并返回最小的
        return hits.reduce((smallest, current) => {
            return this.getAnnotationArea(current) < this.getAnnotationArea(smallest) ? current : smallest;
        });
    }

    /**
     * 计算标注面积
     */
    getAnnotationArea(annotation) {
        switch (annotation.type) {
            case 'point':
                return 0; // 点优先级最高
            case 'rect': {
                const w = Math.abs(annotation.points[1].x - annotation.points[0].x);
                const h = Math.abs(annotation.points[1].y - annotation.points[0].y);
                return w * h;
            }
            case 'quad':
                // 鞋带公式
                let area = 0;
                const pts = annotation.points;
                for (let i = 0; i < pts.length; i++) {
                    const j = (i + 1) % pts.length;
                    area += pts[i].x * pts[j].y;
                    area -= pts[j].x * pts[i].y;
                }
                return Math.abs(area) / 2;
            default:
                return Infinity;
        }
    }

    /**
     * 判断点是否在标注内
     */
    pointInAnnotation(point, annotation) {
        switch (annotation.type) {
            case 'point':
                return this.pointNearPoint(point, annotation.points[0], 10);
            case 'rect':
                return this.pointInRect(point, annotation.points);
            case 'quad':
                return this.pointInPolygon(point, annotation.points);
            default:
                return false;
        }
    }

    pointNearPoint(p1, p2, threshold) {
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        return Math.sqrt(dx * dx + dy * dy) <= threshold;
    }

    pointInRect(point, rectPoints) {
        if (rectPoints.length < 2) return false;
        const x1 = Math.min(rectPoints[0].x, rectPoints[1].x);
        const y1 = Math.min(rectPoints[0].y, rectPoints[1].y);
        const x2 = Math.max(rectPoints[0].x, rectPoints[1].x);
        const y2 = Math.max(rectPoints[0].y, rectPoints[1].y);
        return point.x >= x1 && point.x <= x2 && point.y >= y1 && point.y <= y2;
    }

    pointInPolygon(point, polygonPoints) {
        let inside = false;
        let j = polygonPoints.length - 1;
        for (let i = 0; i < polygonPoints.length; j = i++) {
            const pi = polygonPoints[i];
            const pj = polygonPoints[j];
            if (((pi.y > point.y) !== (pj.y > point.y)) &&
                (point.x < (pj.x - pi.x) * (point.y - pi.y) / (pj.y - pi.y) + pi.x)) {
                inside = !inside;
            }
        }
        return inside;
    }

    /**
     * 查找点击的顶点索引
     */
    findVertexAtPoint(point) {
        const annotation = this.getSelectedAnnotation();
        if (!annotation) return -1;

        for (let i = 0; i < annotation.points.length; i++) {
            if (this.pointNearPoint(point, annotation.points[i], 10 / this.canvasManager.scale)) {
                return i;
            }
        }
        return -1;
    }

    onClick(e) {
        if (!this.isActive) return;

        const point = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        if (this.isDragging) {
            if (this.dragType === 'vertex') {
                this.endVertexDrag();
            } else {
                this.endDrag();
            }
            return;
        }

        const annotation = this.findAnnotationAtPoint(point);
        this.setSelectedAnnotation(annotation);
    }

    onMouseDown(e) {
        if (!this.isActive) return;

        const point = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        const vertexIndex = this.findVertexAtPoint(point);
        if (vertexIndex !== -1) {
            this.startVertexDrag(vertexIndex, point);
            e.preventDefault();
            return;
        }

        const annotation = this.getSelectedAnnotation();
        if (annotation && this.pointInAnnotation(point, annotation)) {
            this.startDrag(point, 'move');
            e.preventDefault();
        }
    }

    onMouseMove(e) {
        if (!this.isActive) return;

        const point = this.canvasManager.screenToImageCoord(e.clientX, e.clientY);

        if (this.isDragging) {
            if (this.dragType === 'vertex') {
                this.updateVertexDrag(point);
            } else {
                this.updateDrag(point);
            }
        } else {
            this.updateHoverState(point);
        }
    }

    onMouseUp(e) {
        if (!this.isActive) return;

        if (this.isDragging) {
            if (this.dragType === 'vertex') {
                this.endVertexDrag();
            } else {
                this.endDrag();
            }
        }
    }

    updateHoverState(point) {
        const vertexIndex = this.findVertexAtPoint(point);
        if (vertexIndex !== -1) {
            this.canvasManager.canvas.style.cursor = 'crosshair';
            return;
        }

        const annotation = this.getSelectedAnnotation();
        if (annotation && this.pointInAnnotation(point, annotation)) {
            this.canvasManager.canvas.style.cursor = 'move';
        } else {
            this.canvasManager.canvas.style.cursor = 'default';
        }
    }

    startVertexDrag(vertexIndex, point) {
        this.isDragging = true;
        this.dragType = 'vertex';
        this.selectedVertexIndex = vertexIndex;
        this.dragStartPos = point;
        this.dragStartAnnotation = JSON.parse(JSON.stringify(this.getSelectedAnnotation()));
        this.canvasManager.canvas.style.cursor = 'crosshair';
    }

    updateVertexDrag(currentPoint) {
        const annotation = this.getSelectedAnnotation();
        if (!annotation || this.selectedVertexIndex === -1) return;

        annotation.points[this.selectedVertexIndex] = {
            x: currentPoint.x,
            y: currentPoint.y
        };

        this.canvasManager.render();

        const dx = currentPoint.x - this.dragStartPos.x;
        const dy = currentPoint.y - this.dragStartPos.y;
        this.showDragTooltip(currentPoint, dx, dy);
    }

    endVertexDrag() {
        if (!this.isDragging) return;

        this.isDragging = false;
        this.dragType = null;
        this.dragStartPos = null;
        this.canvasManager.canvas.style.cursor = 'default';

        if (window.app) {
            window.app.updateStatusBar();
        }

        const annotation = this.getSelectedAnnotation();
        if (annotation && this.dragStartAnnotation) {
            const allAnnotations = this.annotationManager.getCurrentAnnotations();
            const index = allAnnotations.findIndex(a => a.id === annotation.id);
            if (index !== -1) {
                allAnnotations[index] = annotation;
                this.canvasManager.setAnnotations(allAnnotations);

                // 关键：重新设置选中状态
                this.canvasManager.setSelectedAnnotation(annotation.id);
                this.annotationManager.selectAnnotation(annotation.id);

                if (window.app) {
                    window.app.updateAnnotationList();
                }
            }
        }

        this.dragStartAnnotation = null;
    }

    startDrag(point, dragType) {
        this.isDragging = true;
        this.dragType = dragType;
        this.dragStartPos = point;
        this.dragStartAnnotation = JSON.parse(JSON.stringify(this.getSelectedAnnotation()));
        this.canvasManager.canvas.style.cursor = 'move';
    }

    updateDrag(currentPoint) {
        const annotation = this.getSelectedAnnotation();
        if (!annotation || !this.dragStartAnnotation) return;

        const dx = currentPoint.x - this.dragStartPos.x;
        const dy = currentPoint.y - this.dragStartPos.y;

        annotation.points = this.dragStartAnnotation.points.map(p => ({
            x: p.x + dx,
            y: p.y + dy
        }));

        this.canvasManager.render();
        this.showDragTooltip(currentPoint, dx, dy);
    }

    endDrag() {
        if (!this.isDragging) return;

        this.isDragging = false;
        this.dragType = null;
        this.dragStartPos = null;
        this.canvasManager.canvas.style.cursor = 'default';

        if (window.app) {
            window.app.updateStatusBar();
        }

        const annotation = this.getSelectedAnnotation();
        if (annotation && this.dragStartAnnotation) {
            const allAnnotations = this.annotationManager.getCurrentAnnotations();
            const index = allAnnotations.findIndex(a => a.id === annotation.id);
            if (index !== -1) {
                allAnnotations[index] = annotation;
                this.canvasManager.setAnnotations(allAnnotations);

                this.canvasManager.setSelectedAnnotation(annotation.id);
                this.annotationManager.selectAnnotation(annotation.id);

                if (window.app) {
                    window.app.updateAnnotationList();
                }
            }
        }

        this.dragStartAnnotation = null;
    }

    showDragTooltip(point, dx, dy) {
        if (window.app) {
            const statusEl = document.getElementById('currentTool');
            if (statusEl) {
                statusEl.textContent = `拖拽中: ΔX=${dx.toFixed(0)}, ΔY=${dy.toFixed(0)}`;
            }
        }
    }

    cancelDrag() {
        const annotation = this.getSelectedAnnotation();
        if (this.isDragging && this.dragStartAnnotation && annotation) {
            annotation.points = JSON.parse(JSON.stringify(this.dragStartAnnotation.points));
            this.canvasManager.render();
        }
        if (this.dragType === 'vertex') {
            this.endVertexDrag();
        } else {
            this.endDrag();
        }
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SelectTool };
}
