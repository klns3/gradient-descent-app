function getExamplePlotTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    return {
        paperBg: isDark ? '#0f172a' : '#ffffff',
        plotBg: isDark ? '#0f172a' : '#ffffff',
        fontColor: isDark ? '#e5e7eb' : '#111827',
        gridColor: isDark ? 'rgba(148, 163, 184, 0.25)' : '#e5e7eb',
        zeroLineColor: isDark ? 'rgba(226, 232, 240, 0.55)' : '#9ca3af',
        axisLineColor: isDark ? 'rgba(226, 232, 240, 0.35)' : '#d1d5db',
        finishColor: isDark ? '#f8fafc' : '#111827'
    };
}

function calculateExampleFunctionValue(x, y, params) {
    return (
        params.a * x * x +
        params.b * y * y +
        params.c * x * y +
        params.d * x +
        params.e * y +
        params.k
    );
}

function calculateExampleGradient(point, params) {
    return {
        gx: 2 * params.a * point.x + params.c * point.y + params.d,
        gy: 2 * params.b * point.y + params.c * point.x + params.e
    };
}

function buildAxisValuesForExample(start, end, step) {
    const values = [];

    for (let v = start; v <= end; v += step) {
        values.push(Number(v.toFixed(6)));
    }

    return values;
}

function getExampleGridStep(rangeMin, rangeMax) {
    const span = rangeMax - rangeMin;

    if (span <= 4) return 0.08;
    if (span <= 8) return 0.15;
    if (span <= 16) return 0.3;
    if (span <= 30) return 0.6;
    if (span <= 80) return 1;
    if (span <= 160) return 2;
    if (span <= 300) return 5;
    if (span <= 700) return 10;

    return 25;
}

function buildExampleSurfaceData(params, xValues, yValues) {
    const zValues = [];

    for (let yi = 0; yi < yValues.length; yi++) {
        const row = [];

        for (let xi = 0; xi < xValues.length; xi++) {
            row.push(calculateExampleFunctionValue(xValues[xi], yValues[yi], params));
        }

        zValues.push(row);
    }

    return zValues;
}

function buildExampleTrajectory(params) {
    const trajectory = [];

    let point = {
        x: params.x0,
        y: params.y0
    };

    trajectory.push({
        x: point.x,
        y: point.y,
        step_number: 0
    });

    const maxSteps = Math.min(params.max_iterations || 80, 80);
    const epsilon = params.epsilon || 0.001;

    for (let i = 1; i <= maxSteps; i++) {
        const gradient = calculateExampleGradient(point, params);
        const norm = Math.sqrt(gradient.gx * gradient.gx + gradient.gy * gradient.gy);

        if (norm < epsilon) {
            break;
        }

        point = {
            x: point.x - params.learning_rate * gradient.gx,
            y: point.y - params.learning_rate * gradient.gy
        };

        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
            break;
        }

        trajectory.push({
            x: point.x,
            y: point.y,
            step_number: i
        });

        if (Math.abs(point.x) > 10000 || Math.abs(point.y) > 10000) {
            break;
        }
    }

    return trajectory;
}

function makeExampleRangeProportional(range, container) {
    let plotWidth = 1;
    let plotHeight = 1;

    if (container) {
        plotWidth = container.clientWidth || 1;
        plotHeight = container.clientHeight || 1;
    }

    const visualRatio = plotWidth / plotHeight;

    let xMin = range.xMin;
    let xMax = range.xMax;
    let yMin = range.yMin;
    let yMax = range.yMax;

    const xCenter = (xMin + xMax) / 2;
    const yCenter = (yMin + yMax) / 2;

    let xSpan = xMax - xMin;
    let ySpan = yMax - yMin;

    if (xSpan <= 0) xSpan = 4;
    if (ySpan <= 0) ySpan = 4;

    const requiredXSpan = ySpan * visualRatio;
    const requiredYSpan = xSpan / visualRatio;

    if (xSpan < requiredXSpan) {
        xSpan = requiredXSpan;
        xMin = xCenter - xSpan / 2;
        xMax = xCenter + xSpan / 2;
    }

    if (ySpan < requiredYSpan) {
        ySpan = requiredYSpan;
        yMin = yCenter - ySpan / 2;
        yMax = yCenter + ySpan / 2;
    }

    return {
        xMin,
        xMax,
        yMin,
        yMax
    };
}

function buildExamplePlotRange(xs, ys, params, container) {
    let minX = Math.min(...xs);
    let maxX = Math.max(...xs);
    let minY = Math.min(...ys);
    let maxY = Math.max(...ys);

    minX = Math.min(minX, params.x0);
    maxX = Math.max(maxX, params.x0);
    minY = Math.min(minY, params.y0);
    maxY = Math.max(maxY, params.y0);

    let padX = (maxX - minX) * 0.35;
    let padY = (maxY - minY) * 0.35;

    if (padX === 0) padX = 2;
    if (padY === 0) padY = 2;

    const minSpan = 4;

    let xMin = minX - padX;
    let xMax = maxX + padX;
    let yMin = minY - padY;
    let yMax = maxY + padY;

    if (xMax - xMin < minSpan) {
        const center = (xMin + xMax) / 2;
        xMin = center - minSpan / 2;
        xMax = center + minSpan / 2;
    }

    if (yMax - yMin < minSpan) {
        const center = (yMin + yMax) / 2;
        yMin = center - minSpan / 2;
        yMax = center + minSpan / 2;
    }

    return makeExampleRangeProportional(
        {
            xMin,
            xMax,
            yMin,
            yMax
        },
        container
    );
}

function drawExampleMiniPlot(container) {
    if (!container) {
        return;
    }

    const theme = getExamplePlotTheme();

    let params;

    try {
        params = JSON.parse(container.dataset.params);
    } catch (error) {
        console.error('Ошибка чтения параметров учебного примера:', error);
        container.innerHTML = '<div class="mini-plot-empty">Ошибка чтения данных графика.</div>';
        return;
    }

    const trajectory = buildExampleTrajectory(params);

    if (!trajectory || trajectory.length === 0) {
        container.innerHTML = '<div class="mini-plot-empty">Нет данных для построения графика.</div>';
        return;
    }

    const xs = trajectory.map(step => step.x);
    const ys = trajectory.map(step => step.y);

    const range = buildExamplePlotRange(xs, ys, params, container);

    const stepX = getExampleGridStep(range.xMin, range.xMax);
    const stepY = getExampleGridStep(range.yMin, range.yMax);

    const xValues = buildAxisValuesForExample(range.xMin, range.xMax, stepX);
    const yValues = buildAxisValuesForExample(range.yMin, range.yMax, stepY);
    const zValues = buildExampleSurfaceData(params, xValues, yValues);

    const contourTrace = {
        x: xValues,
        y: yValues,
        z: zValues,
        type: 'contour',
        colorscale: 'Viridis',
        showscale: false,
        contours: {
            coloring: 'heatmap',
            showlabels: false
        },
        opacity: 0.85,
        hoverinfo: 'skip'
    };

    const trajectoryTrace = {
        x: xs,
        y: ys,
        mode: 'lines+markers',
        type: 'scatter',
        name: 'Траектория',
        marker: {
            size: 5,
            color: '#ef4444'
        },
        line: {
            width: 2,
            color: '#ef4444'
        },
        text: trajectory.map(step => step.step_number),
        hovertemplate: 'Шаг: %{text}<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    };

    const startTrace = {
        x: [xs[0]],
        y: [ys[0]],
        mode: 'markers',
        type: 'scatter',
        name: 'Старт',
        marker: {
            size: 9,
            color: '#22c55e',
            symbol: 'diamond'
        },
        hovertemplate: 'Старт<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    };

    const finishTrace = {
        x: [xs[xs.length - 1]],
        y: [ys[ys.length - 1]],
        mode: 'markers',
        type: 'scatter',
        name: 'Финиш',
        marker: {
            size: 9,
            color: theme.finishColor,
            symbol: 'circle'
        },
        hovertemplate: 'Финиш<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    };

    const layout = {
        margin: {
            l: 35,
            r: 12,
            t: 10,
            b: 35
        },
        paper_bgcolor: theme.paperBg,
        plot_bgcolor: theme.plotBg,
        font: {
            color: theme.fontColor
        },
        xaxis: {
            title: 'x',
            range: [range.xMin, range.xMax],
            zeroline: true,
            zerolinewidth: 1,
            zerolinecolor: theme.zeroLineColor,
            showgrid: true,
            gridcolor: theme.gridColor,
            linecolor: theme.axisLineColor,
            tickcolor: theme.axisLineColor,
            fixedrange: true
        },
        yaxis: {
            title: 'y',
            range: [range.yMin, range.yMax],
            zeroline: true,
            zerolinewidth: 1,
            zerolinecolor: theme.zeroLineColor,
            showgrid: true,
            gridcolor: theme.gridColor,
            linecolor: theme.axisLineColor,
            tickcolor: theme.axisLineColor,
            fixedrange: true
        },
        showlegend: false
    };

    Plotly.newPlot(
        container,
        [contourTrace, trajectoryTrace, startTrace, finishTrace],
        layout,
        {
            responsive: true,
            displayModeBar: false
        }
    );
}

const renderedExamplePlots = new Set();

function renderExamplePlotOnce(container) {
    if (!container || renderedExamplePlots.has(container)) {
        return;
    }

    drawExampleMiniPlot(container);
    renderedExamplePlots.add(container);
}

function initLazyExamplePlots() {
    const containers = document.querySelectorAll('.example-mini-plot');

    if (!containers.length) {
        return;
    }

    if (!('IntersectionObserver' in window)) {
        containers.forEach(container => renderExamplePlotOnce(container));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                renderExamplePlotOnce(entry.target);
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        rootMargin: '250px',
        threshold: 0.01
    });

    containers.forEach(container => {
        observer.observe(container);
    });
}

function redrawRenderedExamplePlots() {
    renderedExamplePlots.forEach(container => {
        drawExampleMiniPlot(container);
    });
}

document.addEventListener('DOMContentLoaded', initLazyExamplePlots);
window.addEventListener('themeChanged', redrawRenderedExamplePlots);