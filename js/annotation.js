/**
 * 标注数据管理器
 * 负责标注的增删改查和数据导入导出
 */
class AnnotationManager {
    constructor() {
        // 标注数据存储
        this.annotations = new Map(); // key: imageName, value: annotationArray
        this.currentImage = null;
        this.selectedAnnotationId = null;

        // 生成唯一ID
        this.generateId = () => {
            return 'ann_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        };
    }

    /**
     * 设置当前图片
     * @param {string} imageName
     */
    setCurrentImage(imageName) {
        this.currentImage = imageName;
        this.selectedAnnotationId = null;

        // 如果没有该图片的标注数据，初始化空数组
        if (!this.annotations.has(imageName)) {
            this.annotations.set(imageName, []);
        }

        return this.getAnnotationsForImage(imageName);
    }

    /**
     * 获取当前图片的标注
     * @returns {Array}
     */
    getCurrentAnnotations() {
        if (!this.currentImage) return [];
        return this.annotations.get(this.currentImage) || [];
    }

    /**
     * 获取指定图片的标注
     * @param {string} imageName
     * @returns {Array}
     */
    getAnnotationsForImage(imageName) {
        return this.annotations.get(imageName) || [];
    }

    /**
     * 添加标注
     * @param {string} type - 标注类型: point, rect, polygon
     * @param {Array} points - 坐标点数组 [{x, y}, ...]
     * @param {string} description - 描述文本
     * @returns {Object} 创建的标注对象
     */
    addAnnotation(type, points, description = '') {
        if (!this.currentImage) {
            throw new Error('No current image selected');
        }

        // 验证坐标数据
        if (!points || points.length === 0) {
            throw new Error('Points are required');
        }

        // 验证并清理坐标数据（确保为数字）
        const validatedPoints = points.map(p => ({
            x: Math.round(Number(p.x)),
            y: Math.round(Number(p.y))
        }));

        const annotation = {
            id: this.generateId(),
            type: type,
            points: validatedPoints,
            description: description.trim(),
            createdAt: new Date().toISOString()
        };

        const imageAnnotations = this.annotations.get(this.currentImage);
        imageAnnotations.push(annotation);

        return annotation;
    }

    /**
     * 更新标注描述
     * @param {string} annotationId
     * @param {string} description
     * @returns {boolean}
     */
    updateAnnotationDescription(annotationId, description) {
        if (!this.currentImage) return false;

        const imageAnnotations = this.annotations.get(this.currentImage);
        const annotation = imageAnnotations.find(a => a.id === annotationId);

        if (annotation) {
            annotation.description = description.trim();
            return true;
        }

        return false;
    }

    /**
     * 删除标注
     * @param {string} annotationId
     * @returns {boolean}
     */
    deleteAnnotation(annotationId) {
        if (!this.currentImage) return false;

        const imageAnnotations = this.annotations.get(this.currentImage);
        const index = imageAnnotations.findIndex(a => a.id === annotationId);

        if (index !== -1) {
            imageAnnotations.splice(index, 1);
            if (this.selectedAnnotationId === annotationId) {
                this.selectedAnnotationId = null;
            }
            return true;
        }

        return false;
    }

    /**
     * 选中标注
     * @param {string} annotationId
     */
    selectAnnotation(annotationId) {
        this.selectedAnnotationId = annotationId;
    }

    /**
     * 获取选中的标注
     * @returns {Object|null}
     */
    getSelectedAnnotation() {
        if (!this.currentImage || !this.selectedAnnotationId) return null;

        const imageAnnotations = this.annotations.get(this.currentImage);
        return imageAnnotations.find(a => a.id === this.selectedAnnotationId) || null;
    }

    /**
     * 清除所有数据
     */
    clearAll() {
        this.annotations.clear();
        this.currentImage = null;
        this.selectedAnnotationId = null;
    }

    /**
     * 导出数据为JSON格式
     * @param {Object} imageSizes - 图片尺寸映射 { imageName: { width, height } }
     * @returns {Object}
     */
    exportToJSON(imageSizes = {}) {
        const result = {};

        this.annotations.forEach((annotations, imageName) => {
            // 获取当前图片的尺寸（如果没有提供，使用一个很大的默认值）
            const imageSize = imageSizes[imageName] || { width: 999999, height: 999999 };

            // 按顺时针排序坐标点，并进行边界限制
            const sortedAnnotations = annotations.map(ann => ({
                ...ann,
                points: this.sortPointsClockwise(ann.points, ann.type, imageSize.width, imageSize.height)
            }));

            result[imageName] = sortedAnnotations;
        });

        return result;
    }

    /**
     * 按顺时针排序坐标点
     * @param {Array} points
     * @param {string} type
     * @returns {Array}
     */
    sortPointsClockwise(points, type, imageWidth, imageHeight) {
        // 边界限制函数
        const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

        // 限制坐标值在有效范围内
        const clampPoint = (p) => ({
            x: clamp(p.x, 0, imageWidth),
            y: clamp(p.y, 0, imageHeight)
        });

        if (type === 'rect') {
            // 矩形：确保是左上、右下两个点
            if (points.length === 2) {
                const x1 = Math.min(points[0].x, points[1].x);
                const y1 = Math.min(points[0].y, points[1].y);
                const x2 = Math.max(points[0].x, points[1].x);
                const y2 = Math.max(points[0].y, points[1].y);
                return [
                    clampPoint({ x: x1, y: y1 }),
                    clampPoint({ x: x2, y: y2 })
                ];
            }
            return points.map(clampPoint);
        }

        if (type !== 'quad' || points.length !== 4) {
            // 点或其他类型保持原顺序，但限制坐标
            return points.map(clampPoint);
        }

        // 四边形：按左上、右上、右下、左下的顺序排列
        // 先限制所有点的坐标
        const clampedPoints = points.map(clampPoint);

        // 1. 找出y值最小和最大的点（上排和下排）
        const sortedByY = [...clampedPoints].sort((a, b) => a.y - b.y);
        const topPoints = sortedByY.slice(0, 2);
        const bottomPoints = sortedByY.slice(2);

        // 2. 在上排点中，x值较小的是左上，较大的是右上
        const topLeft = topPoints[0].x < topPoints[1].x ? topPoints[0] : topPoints[1];
        const topRight = topPoints[0].x < topPoints[1].x ? topPoints[1] : topPoints[0];

        // 3. 在下排点中，x值较大的是右下，较小的是左下
        const bottomRight = bottomPoints[0].x > bottomPoints[1].x ? bottomPoints[0] : bottomPoints[1];
        const bottomLeft = bottomPoints[0].x > bottomPoints[1].x ? bottomPoints[1] : bottomPoints[0];

        // 返回按左上、右上、右下、左下顺序排列的点
        return [topLeft, topRight, bottomRight, bottomLeft];
    }

    /**
     * 从JSON导入数据
     * @param {Object} data
     */
    importFromJSON(data) {
        this.annotations.clear();

        Object.entries(data).forEach(([imageName, annotations]) => {
            this.annotations.set(imageName, annotations.map(ann => ({
                ...ann,
                id: ann.id || this.generateId()
            })));
        });
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AnnotationManager;
}
