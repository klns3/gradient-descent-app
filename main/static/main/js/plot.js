let fixedPlotRange = null;

function getPlotTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    return {
        paperBg: isDark ? '#0f172a' : '#ffffff',
        plotBg: isDark ? '#0f172a' : '#ffffff',
        fontColor: isDark ? '#e5e7eb' : '#111827',
        gridColor: isDark ? 'rgba(148, 163, 184, 0.25)' : '#e5e7eb',
        zeroLineColor: isDark ? 'rgba(226, 232, 240, 0.55)' : '#9ca3af',
        axisLineColor: isDark ? 'rgba(226, 232, 240, 0.35)' : '#d1d5db',
        currentPointColor: isDark ? '#f8fafc' : '#111827',
        currentPointBorder: isDark ? '#020617' : '#ffffff',
        warningColor: isDark ? '#fbbf24' : '#b45309'
    };
}

function resetFixedPlotRange() {
    fixedPlotRange = null;
}

function buildAxisValues(start, end, step) {
    const values = [];

    for (let v = start; v <= end; v += step) {
        values.push(Number(v.toFixed(6)));
    }

    return values;
}

function buildSurfaceData(params, xValues, yValues) {
    const zValues = [];

    for (let yi = 0; yi < yValues.length; yi++) {
        const row = [];

        for (let xi = 0; xi < xValues.length; xi++) {
            row.push(
                f(
                    xValues[xi],
                    yValues[yi],
                    params.a,
                    params.b,
                    params.c,
                    params.d,
                    params.e,
                    params.k
                )
            );
        }

        zValues.push(row);
    }

    return zValues;
}

function buildInitialPlotRange(params) {
    const centerX = params.x0;
    const centerY = params.y0;

    const minSpan = 8;

    return {
        xMin: centerX - minSpan / 2,
        xMax: centerX + minSpan / 2,
        yMin: centerY - minSpan / 2,
        yMax: centerY + minSpan / 2
    };
}

function getOrCreateFixedPlotRange(params, trajectory = []) {
    if (!fixedPlotRange) {
        fixedPlotRange = buildInitialPlotRange(params);
    }

    if (!trajectory || trajectory.length === 0) {
        return makeRangeProportionalToPlot(fixedPlotRange);
    }

    const xs = trajectory.map(p => p.x);
    const ys = trajectory.map(p => p.y);

    const minX = Math.min(...xs, params.x0);
    const maxX = Math.max(...xs, params.x0);
    const minY = Math.min(...ys, params.y0);
    const maxY = Math.max(...ys, params.y0);

    const padding = 2;

    const outside =
        minX < fixedPlotRange.xMin + 0.5 ||
        maxX > fixedPlotRange.xMax - 0.5 ||
        minY < fixedPlotRange.yMin + 0.5 ||
        maxY > fixedPlotRange.yMax - 0.5;

    if (outside) {
        fixedPlotRange = {
            xMin: Math.min(fixedPlotRange.xMin, minX - padding),
            xMax: Math.max(fixedPlotRange.xMax, maxX + padding),
            yMin: Math.min(fixedPlotRange.yMin, minY - padding),
            yMax: Math.max(fixedPlotRange.yMax, maxY + padding)
        };
    }

    return makeRangeProportionalToPlot(fixedPlotRange);
}

function makeRangeProportionalToPlot(range) {
    const plotElement = document.getElementById('plot2d');

    let plotWidth = 1;
    let plotHeight = 1;

    if (plotElement) {
        plotWidth = plotElement.clientWidth || 1;
        plotHeight = plotElement.clientHeight || 1;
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

    if (xSpan <= 0) {
        xSpan = 8;
    }

    if (ySpan <= 0) {
        ySpan = 8;
    }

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

function getGridStep(rangeMin, rangeMax) {
    const span = rangeMax - rangeMin;

    if (span <= 4) return 0.05;
    if (span <= 8) return 0.1;
    if (span <= 16) return 0.2;
    if (span <= 30) return 0.5;
    if (span <= 80) return 1;
    if (span <= 160) return 2;
    if (span <= 300) return 5;
    if (span <= 700) return 10;
    if (span <= 1500) return 25;

    return 50;
}

function build3DTrajectoryZ(params, trajectory) {
    return trajectory.map(point => calculateFunctionValue(point, params));
}

function calculateAnalyticalMinimum(params) {
    const determinant = 4 * params.a * params.b - params.c * params.c;

    if (Math.abs(determinant) < 1e-12) {
        return null;
    }

    const x = (params.c * params.e - 2 * params.b * params.d) / determinant;
    const y = (params.c * params.d - 2 * params.a * params.e) / determinant;

    const hasStrictMinimum = params.a > 0 && determinant > 0;

    return {
        x,
        y,
        value: f(x, y, params.a, params.b, params.c, params.d, params.e, params.k),
        hasStrictMinimum
    };
}

function renderPlot(plotId, traces, layout, config) {
    const plotElement = document.getElementById(plotId);

    if (!plotElement) {
        return;
    }

    Plotly.react(plotId, traces, layout, config);
}

function drawPlots(params, trajectory, currentPoint) {
    const range = getOrCreateFixedPlotRange(params, trajectory);

    const stepX = getGridStep(range.xMin, range.xMax);
    const stepY = getGridStep(range.yMin, range.yMax);

    const xValues = buildAxisValues(range.xMin, range.xMax, stepX);
    const yValues = buildAxisValues(range.yMin, range.yMax, stepY);
    const zValues = buildSurfaceData(params, xValues, yValues);

    const analyticalMinimum = calculateAnalyticalMinimum(params);

    draw2DPlot(
        params,
        trajectory,
        currentPoint,
        xValues,
        yValues,
        zValues,
        range,
        analyticalMinimum
    );

    draw3DPlot(
        params,
        trajectory,
        currentPoint,
        xValues,
        yValues,
        zValues,
        range,
        analyticalMinimum
    );
}

function draw2DPlot(params, trajectory, currentPoint, xValues, yValues, zValues, range, analyticalMinimum) {
    const theme = getPlotTheme();

    const contourTrace = {
        x: xValues,
        y: yValues,
        z: zValues,
        type: 'contour',
        colorscale: 'Viridis',
        contours: {
            coloring: 'heatmap',
            showlabels: false
        },
        line: {
            smoothing: 0.85
        },
        hovertemplate: 'x: %{x:.4f}<br>y: %{y:.4f}<br>f(x,y): %{z:.4f}<extra></extra>'
    };

    const trajectoryTrace = {
        x: trajectory.map(p => p.x),
        y: trajectory.map(p => p.y),
        mode: 'lines+markers',
        type: 'scatter',
        name: 'Траектория',
        marker: {
            size: 8,
            color: '#ef4444'
        },
        line: {
            width: 3,
            color: '#ef4444'
        },
        text: trajectory.map((p, i) => `Шаг ${i}`),
        hovertemplate: '%{text}<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    };

    const currentPointTrace = currentPoint ? {
        x: [currentPoint.x],
        y: [currentPoint.y],
        mode: 'markers',
        type: 'scatter',
        name: 'Текущая точка',
        marker: {
            size: 15,
            color: theme.currentPointColor,
            symbol: 'circle',
            line: {
                width: 2,
                color: theme.currentPointBorder
            }
        },
        hovertemplate: 'Текущая точка<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    } : null;

    const startPointTrace = trajectory.length > 0 ? {
        x: [trajectory[0].x],
        y: [trajectory[0].y],
        mode: 'markers',
        type: 'scatter',
        name: 'Старт',
        marker: {
            size: 12,
            color: '#22c55e',
            symbol: 'diamond'
        },
        hovertemplate: 'Начальная точка<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    } : null;

    const minimumTrace = analyticalMinimum && analyticalMinimum.hasStrictMinimum ? {
        x: [analyticalMinimum.x],
        y: [analyticalMinimum.y],
        mode: 'markers',
        type: 'scatter',
        name: 'Аналитический минимум',
        marker: {
            size: 14,
            color: '#f59e0b',
            symbol: 'x'
        },
        hovertemplate: 'Аналитический минимум<br>x: %{x:.4f}<br>y: %{y:.4f}<extra></extra>'
    } : null;

    const traces = [contourTrace];

    if (trajectory.length > 0) traces.push(trajectoryTrace);
    if (startPointTrace) traces.push(startPointTrace);
    if (currentPointTrace) traces.push(currentPointTrace);
    if (minimumTrace) traces.push(minimumTrace);

    const layout = {
        title: 'Движение точки по линиям уровня',
        paper_bgcolor: theme.paperBg,
        plot_bgcolor: theme.plotBg,
        font: {
            color: theme.fontColor
        },
        xaxis: {
            title: 'x',
            zeroline: true,
            zerolinewidth: 1,
            zerolinecolor: theme.zeroLineColor,
            gridcolor: theme.gridColor,
            linecolor: theme.axisLineColor,
            tickcolor: theme.axisLineColor,
            range: [range.xMin, range.xMax]
        },
        yaxis: {
            title: 'y',
            zeroline: true,
            zerolinewidth: 1,
            zerolinecolor: theme.zeroLineColor,
            gridcolor: theme.gridColor,
            linecolor: theme.axisLineColor,
            tickcolor: theme.axisLineColor,
            range: [range.yMin, range.yMax]
        },
        margin: {
            l: 60,
            r: 30,
            t: 60,
            b: 60
        },
        legend: {
            orientation: 'h',
            y: 1.12
        },
        transition: {
            duration: 120,
            easing: 'cubic-in-out'
        },
        annotations: analyticalMinimum && !analyticalMinimum.hasStrictMinimum ? [
            {
                text: 'Строгий минимум не гарантирован',
                xref: 'paper',
                yref: 'paper',
                x: 1,
                y: 1.12,
                showarrow: false,
                font: {
                    size: 12,
                    color: theme.warningColor
                },
                align: 'right'
            }
        ] : []
    };

    renderPlot('plot2d', traces, layout, {
        responsive: true,
        displayModeBar: true
    });
}

function draw3DPlot(params, trajectory, currentPoint, xValues, yValues, zValues, range, analyticalMinimum) {
    const theme = getPlotTheme();
    const trajectoryZ = build3DTrajectoryZ(params, trajectory);

    const surfaceTrace = {
        x: xValues,
        y: yValues,
        z: zValues,
        type: 'surface',
        colorscale: 'Viridis',
        opacity: 0.9,
        showscale: true,
        hovertemplate: 'x: %{x:.4f}<br>y: %{y:.4f}<br>f(x,y): %{z:.4f}<extra></extra>'
    };

    const trajectoryTrace3D = {
        x: trajectory.map(p => p.x),
        y: trajectory.map(p => p.y),
        z: trajectoryZ,
        mode: 'lines+markers',
        type: 'scatter3d',
        name: 'Траектория',
        line: {
            width: 6,
            color: '#ef4444'
        },
        marker: {
            size: 4,
            color: '#ef4444'
        },
        text: trajectory.map((p, i) => `Шаг ${i}`),
        hovertemplate: '%{text}<br>x: %{x:.4f}<br>y: %{y:.4f}<br>f(x,y): %{z:.4f}<extra></extra>'
    };

    const startTrace3D = trajectory.length > 0 ? {
        x: [trajectory[0].x],
        y: [trajectory[0].y],
        z: [trajectoryZ[0]],
        mode: 'markers',
        type: 'scatter3d',
        name: 'Старт',
        marker: {
            size: 6,
            color: '#22c55e',
            symbol: 'diamond'
        },
        hovertemplate: 'Старт<br>x: %{x:.4f}<br>y: %{y:.4f}<br>f(x,y): %{z:.4f}<extra></extra>'
    } : null;

    const currentPointTrace3D = currentPoint ? {
        x: [currentPoint.x],
        y: [currentPoint.y],
        z: [calculateFunctionValue(currentPoint, params)],
        mode: 'markers',
        type: 'scatter3d',
        name: 'Текущая точка',
        marker: {
            size: 7,
            color: theme.currentPointColor,
            symbol: 'circle'
        },
        hovertemplate: 'Текущая точка<br>x: %{x:.4f}<br>y: %{y:.4f}<br>f(x,y): %{z:.4f}<extra></extra>'
    } : null;

    const minimumTrace3D = analyticalMinimum && analyticalMinimum.hasStrictMinimum ? {
        x: [analyticalMinimum.x],
        y: [analyticalMinimum.y],
        z: [analyticalMinimum.value],
        mode: 'markers',
        type: 'scatter3d',
        name: 'Аналитический минимум',
        marker: {
            size: 7,
            color: '#f59e0b',
            symbol: 'x'
        },
        hovertemplate: 'Аналитический минимум<br>x: %{x:.4f}<br>y: %{y:.4f}<br>f(x,y): %{z:.4f}<extra></extra>'
    } : null;

    const traces3D = [surfaceTrace];

    if (trajectory.length > 0) traces3D.push(trajectoryTrace3D);
    if (startTrace3D) traces3D.push(startTrace3D);
    if (currentPointTrace3D) traces3D.push(currentPointTrace3D);
    if (minimumTrace3D) traces3D.push(minimumTrace3D);

    const layout3D = {
        title: 'Поверхность функции и движение точки',
        paper_bgcolor: theme.paperBg,
        font: {
            color: theme.fontColor
        },
        uirevision: 'keep-3d-camera',
        margin: {
            l: 0,
            r: 0,
            t: 60,
            b: 0
        },
        scene: {
            bgcolor: theme.plotBg,
            xaxis: {
                title: 'x',
                range: [range.xMin, range.xMax],
                backgroundcolor: theme.plotBg,
                gridcolor: theme.gridColor,
                zerolinecolor: theme.zeroLineColor,
                linecolor: theme.axisLineColor,
                tickcolor: theme.axisLineColor
            },
            yaxis: {
                title: 'y',
                range: [range.yMin, range.yMax],
                backgroundcolor: theme.plotBg,
                gridcolor: theme.gridColor,
                zerolinecolor: theme.zeroLineColor,
                linecolor: theme.axisLineColor,
                tickcolor: theme.axisLineColor
            },
            zaxis: {
                title: 'f(x, y)',
                backgroundcolor: theme.plotBg,
                gridcolor: theme.gridColor,
                zerolinecolor: theme.zeroLineColor,
                linecolor: theme.axisLineColor,
                tickcolor: theme.axisLineColor
            },
            camera: {
                eye: {
                    x: 1.8,
                    y: -1.9,
                    z: 1.35
                }
            }
        },
        legend: {
            orientation: 'h',
            y: 1.05
        },
        annotations: analyticalMinimum && !analyticalMinimum.hasStrictMinimum ? [
            {
                text: 'Строгий минимум не гарантирован',
                xref: 'paper',
                yref: 'paper',
                x: 1,
                y: 1.05,
                showarrow: false,
                font: {
                    size: 12,
                    color: theme.warningColor
                },
                align: 'right'
            }
        ] : []
    };

    renderPlot('plot3d', traces3D, layout3D, {
        responsive: true,
        displayModeBar: true
    });
}

function updateAnimated2DPoint(point) {
    const plotElement = document.getElementById('plot2d');

    if (!plotElement || !plotElement.data) {
        return;
    }

    const currentPointTraceIndex = plotElement.data.findIndex(trace => trace.name === 'Текущая точка');

    if (currentPointTraceIndex === -1) {
        return;
    }

    Plotly.restyle('plot2d', {
        x: [[point.x]],
        y: [[point.y]]
    }, [currentPointTraceIndex]);
}

window.addEventListener('themeChanged', function () {
    if (
        typeof getParams === 'function' &&
        typeof trajectory !== 'undefined' &&
        typeof currentPoint !== 'undefined' &&
        currentPoint
    ) {
        drawPlots(getParams(), trajectory, currentPoint);
    }
});