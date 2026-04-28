let currentPoint = null;
let trajectory = [];
let stepNumber = 0;
let autoModeTimer = null;
let stopReason = null;
let animationInProgress = false;

const ANIMATION_DURATION = 420;

function renderPointsTable(params) {
    const tableBody = document.getElementById('pointsTableBody');
    const pointsCounter = document.getElementById('pointsCounter');

    if (!tableBody) {
        return;
    }

    const pointsWithoutStart = trajectory.slice(1);

    if (!pointsWithoutStart || pointsWithoutStart.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-secondary py-4">
                    Точки появятся после выполнения первого шага.
                </td>
            </tr>
        `;

        if (pointsCounter) {
            pointsCounter.textContent = '(0)';
        }

        return;
    }

    const rows = pointsWithoutStart.map((point, index) => {
        const stepIndex = index + 1;
        const gradient = calculateGradient(point, params);
        const norm = gradientNorm(gradient);
        const logNorm = norm > 0 ? Math.log10(norm) : null;
        const value = calculateFunctionValue(point, params);

        return `
            <tr>
                <td><span class="table-step-badge">${stepIndex}</span></td>
                <td>${formatNumber(point.x)}</td>
                <td>${formatNumber(point.y)}</td>
                <td>${formatNumber(gradient.gx)}</td>
                <td>${formatNumber(gradient.gy)}</td>
                <td>${formatNumber(norm)}</td>
                <td>${logNorm !== null ? formatNumber(logNorm) : '—'}</td>
                <td>${formatNumber(value)}</td>
            </tr>
        `;
    }).join('');

    tableBody.innerHTML = rows;

    if (pointsCounter) {
        pointsCounter.textContent = `(${pointsWithoutStart.length})`;
    }
}

function initializeDescent() {
    stopAutoMode();

    const params = getParams();
    const validationErrors = validateParams(params);

    if (validationErrors.length > 0) {
        showMessage('Ошибка: ' + validationErrors[0]);
        return false;
    }

    currentPoint = {
        x: params.x0,
        y: params.y0
    };

    trajectory = [
        {
            x: currentPoint.x,
            y: currentPoint.y
        }
    ];

    stepNumber = 0;
    stopReason = null;
    animationInProgress = false;

    resetFixedPlotRange();

    drawPlots(params, trajectory, currentPoint);
    updateInfo(currentPoint, stepNumber, params);
    renderPointsTable(params);

    showMessage('Алгоритм инициализирован. Можно выполнять шаги.');

    enableStartPointMouseControl();

    return true;
}

function getStopReasonByState(params) {
    if (!currentPoint) {
        return null;
    }

    const gradient = calculateGradient(currentPoint, params);
    const norm = gradientNorm(gradient);

    if (norm < params.epsilon) {
        return 'epsilon_reached';
    }

    if (stepNumber >= params.iterations) {
        return 'max_iterations';
    }

    return null;
}

function animateStep(startPoint, endPoint, params, onFinish) {
    animationInProgress = true;

    const startTime = performance.now();

    function frame(now) {
        const progress = Math.min((now - startTime) / ANIMATION_DURATION, 1);
        const smoothProgress = 1 - Math.pow(1 - progress, 3);

        const animatedPoint = {
            x: startPoint.x + (endPoint.x - startPoint.x) * smoothProgress,
            y: startPoint.y + (endPoint.y - startPoint.y) * smoothProgress
        };

        updateAnimated2DPoint(animatedPoint);
        updateInfo(animatedPoint, stepNumber + 1, params);

        if (progress < 1) {
            requestAnimationFrame(frame);
        } else {
            animationInProgress = false;
            onFinish();
        }
    }

    requestAnimationFrame(frame);
}

function doStep() {
    if (animationInProgress) {
        return;
    }

    if (!currentPoint) {
        if (!initializeDescent()) {
            return;
        }
    }

    const params = getParams();
    const validationErrors = validateParams(params);

    if (validationErrors.length > 0) {
        showMessage('Ошибка: ' + validationErrors[0]);
        return;
    }

    if (stepNumber >= params.iterations) {
        stopReason = 'max_iterations';
        showMessage('Достигнуто максимальное число итераций.');
        stopAutoMode();
        return;
    }

    const gradientBeforeStep = calculateGradient(currentPoint, params);
    const normBeforeStep = gradientNorm(gradientBeforeStep);

    if (normBeforeStep < params.epsilon) {
        stopReason = 'epsilon_reached';
        showMessage('Достигнута заданная точность. Алгоритм остановлен.');
        stopAutoMode();
        return;
    }

    const startPoint = {
        x: currentPoint.x,
        y: currentPoint.y
    };

    const nextPoint = makeGradientStep(currentPoint, params);

    animateStep(startPoint, nextPoint, params, function () {
        currentPoint = nextPoint;

        trajectory.push({
            x: currentPoint.x,
            y: currentPoint.y
        });

        stepNumber++;

        drawPlots(params, trajectory, currentPoint);
        updateInfo(currentPoint, stepNumber, params);
        renderPointsTable(params);

        const gradient = calculateGradient(currentPoint, params);
        const norm = gradientNorm(gradient);

        if (norm < params.epsilon) {
            stopReason = 'epsilon_reached';
            showMessage('Достигнута заданная точность. Точка близка к минимуму.');
            stopAutoMode();
        } else if (stepNumber >= params.iterations) {
            stopReason = 'max_iterations';
            showMessage('Достигнуто максимальное число итераций.');
            stopAutoMode();
        } else {
            showMessage(`Выполнен шаг ${stepNumber}.`);
        }
    });
}

function resetDescent() {
    stopAutoMode();

    currentPoint = null;
    trajectory = [];
    stepNumber = 0;
    stopReason = null;
    animationInProgress = false;

    resetInfo();
    resetFixedPlotRange();

    Plotly.purge('plot2d');
    Plotly.purge('plot3d');

    renderPointsTable(getParams());

    showMessage('Состояние сброшено.');
}

function runAllSteps() {
    if (animationInProgress) {
        return;
    }

    const params = getParams();
    const validationErrors = validateParams(params);

    if (validationErrors.length > 0) {
        showMessage('Ошибка: ' + validationErrors[0]);
        return;
    }

    if (!currentPoint) {
        initializeDescent();
    }

    stopReason = null;

    while (stepNumber < params.iterations) {
        const gradient = calculateGradient(currentPoint, params);
        const norm = gradientNorm(gradient);

        if (norm < params.epsilon) {
            stopReason = 'epsilon_reached';
            showMessage('Расчёт завершён: достигнута заданная точность.');
            break;
        }

        currentPoint = makeGradientStep(currentPoint, params);

        trajectory.push({
            x: currentPoint.x,
            y: currentPoint.y
        });

        stepNumber++;
    }

    if (stepNumber >= params.iterations && !stopReason) {
        stopReason = 'max_iterations';
    }

    drawPlots(params, trajectory, currentPoint);
    updateInfo(currentPoint, stepNumber, params);
    renderPointsTable(params);

    if (stopReason === 'max_iterations') {
        showMessage('Автоматический расчёт завершён: достигнут предел итераций.');
    }
}

function startAutoMode() {
    stopAutoMode();

    if (!currentPoint) {
        if (!initializeDescent()) {
            return;
        }
    }

    const params = getParams();
    const validationErrors = validateParams(params);

    if (validationErrors.length > 0) {
        showMessage('Ошибка: ' + validationErrors[0]);
        return;
    }

    stopReason = null;
    showMessage('Запущен автоматический режим.');

    autoModeTimer = setInterval(() => {
        if (animationInProgress) {
            return;
        }

        const params = getParams();
        const reason = getStopReasonByState(params);

        if (reason === 'max_iterations') {
            stopReason = 'max_iterations';
            stopAutoMode();
            showMessage('Автоматический режим завершён: достигнут предел итераций.');
            return;
        }

        if (reason === 'epsilon_reached') {
            stopReason = 'epsilon_reached';
            stopAutoMode();
            showMessage('Автоматический режим завершён: достигнута заданная точность.');
            return;
        }

        doStep();
    }, ANIMATION_DURATION + 140);
}

function stopAutoMode() {
    if (autoModeTimer) {
        clearInterval(autoModeTimer);
        autoModeTimer = null;
    }
}

function saveRun() {
    if (!currentPoint || trajectory.length === 0) {
        showMessage('Нет данных для сохранения.');
        return;
    }

    if (animationInProgress) {
        showMessage('Дождитесь завершения анимации текущего шага.');
        return;
    }

    const params = getParams();
    const validationErrors = validateParams(params);

    if (validationErrors.length > 0) {
        showMessage('Ошибка: ' + validationErrors[0]);
        return;
    }

    const finalGradient = calculateGradient(currentPoint, params);
    const finalNorm = gradientNorm(finalGradient);

    const finalLogNorm = finalNorm > 0 ? Math.log10(finalNorm) : null;
    const finalValue = calculateFunctionValue(currentPoint, params);

    const analytical = calculateAnalyticalMinimum(params);
    const errorToMinimum = calculateError(currentPoint, analytical);

    let errorByValue = null;

    if (analytical && analytical.hasStrictMinimum) {
    errorByValue = Math.abs(finalValue - analytical.value);
    }

    const functionAnalysis = analyzeQuadraticFunction(params);
    const learningRateAnalysis = getLearningRateAnalysis(params);

    let finalStopReason = stopReason;

    if (!finalStopReason) {
        finalStopReason = finalNorm < params.epsilon ? 'epsilon_reached' : 'max_iterations';
    }

    const data = {
        a: params.a,
        b: params.b,
        c: params.c,
        d: params.d,
        e: params.e,
        k: params.k,
        x0: params.x0,
        y0: params.y0,
        learning_rate: params.learningRate,
        max_iterations: params.iterations,
        epsilon: params.epsilon,
        final_x: currentPoint.x,
        final_y: currentPoint.y,
        final_value: finalValue,

        final_grad_x: finalGradient.gx,
        final_grad_y: finalGradient.gy,
        final_grad_norm: finalNorm,
        final_log_grad_norm: finalLogNorm,

        error_to_minimum: errorToMinimum,
        error_by_value: errorByValue,

        extremum_type: functionAnalysis.type,

        hessian_11: functionAnalysis.hessian.h11,
        hessian_12: functionAnalysis.hessian.h12,
        hessian_21: functionAnalysis.hessian.h21,
        hessian_22: functionAnalysis.hessian.h22,

        lambda_1: functionAnalysis.eigen.lambda1,
        lambda_2: functionAnalysis.eigen.lambda2,

        learning_rate_analysis: learningRateAnalysis.text,
        steps_count: stepNumber,
        status: finalNorm < params.epsilon ? 'completed' : 'stopped',
        stop_reason: finalStopReason,
        steps: trajectory.map((point, index) => {
            const gradient = calculateGradient(point, params);

            return {
                step_number: index,
                x: point.x,
                y: point.y,
                grad_x: gradient.gx,
                grad_y: gradient.gy,
                function_value: calculateFunctionValue(point, params)
            };
        })
    };

    fetch('/save-run/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCSRFToken()
        },
        body: JSON.stringify(data)
    })
        .then(response => {
            if (!response.ok) {
                throw new Error('Ошибка HTTP: ' + response.status);
            }

            return response.json();
        })
        .then(result => {
            if (result.status === 'ok') {
                showMessage(`Результат сохранён в базу. ID запуска: ${result.run_id}`);
            } else {
                showMessage('Ошибка сохранения.');
            }
        })
        .catch(error => {
            console.error(error);
            showMessage('Ошибка сохранения в базу.');
        });
}

function exportToCSV() {
    if (!trajectory || trajectory.length === 0) {
        showMessage('Нет данных для экспорта в CSV.');
        return;
    }

    const params = getParams();

    const rows = [
        ['step', 'x', 'y', 'grad_x', 'grad_y', 'grad_norm', 'log10_grad_norm', 'function_value']
    ];

    trajectory.forEach((point, index) => {
        const gradient = calculateGradient(point, params);
        const norm = gradientNorm(gradient);
        const logNorm = norm > 0 ? Math.log10(norm) : '';

        rows.push([
            index,
            point.x,
            point.y,
            gradient.gx,
            gradient.gy,
            norm,
            logNorm,
            calculateFunctionValue(point, params)
        ]);
    });

    const csvContent = rows
        .map(row => row.join(';'))
        .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
        type: 'text/csv;charset=utf-8;'
    });

    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.href = url;
    link.download = `gradient_descent_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    showMessage('CSV-файл экспортирован.');
}

function printResults() {
    if (!trajectory || trajectory.length === 0) {
        showMessage('Нет данных для печати.');
        return;
    }

    window.print();
}

async function exportToPDF() {
    if (!trajectory || trajectory.length === 0) {
        showMessage('Нет данных для экспорта в PDF.');
        return;
    }

    if (!window.jspdf) {
        showMessage('Библиотека jsPDF не загружена.');
        return;
    }

    const params = getParams();
    const analysis = analyzeQuadraticFunction(params);
    const lrAnalysis = getLearningRateAnalysis(params);

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'mm', 'a4');

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    let y = 15;

    function addTitle(text) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(16);
        pdf.text(text, 15, y);
        y += 10;
    }

    function addSection(text) {
        if (y > pageHeight - 25) {
            pdf.addPage();
            y = 15;
        }

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text(text, 15, y);
        y += 7;
    }

    function addLine(label, value) {
        if (y > pageHeight - 15) {
            pdf.addPage();
            y = 15;
        }

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text(`${label}: ${value}`, 15, y);
        y += 6;
    }

    showMessage('Формируется PDF-отчёт...');

    try {
        addTitle('Gradient Descent Report');

        addSection('1. Function');
        addLine('Function', 'f(x,y) = ax^2 + by^2 + cxy + dx + ey + k');
        addLine('a', params.a);
        addLine('b', params.b);
        addLine('c', params.c);
        addLine('d', params.d);
        addLine('e', params.e);
        addLine('k', params.k);

        addSection('2. Algorithm parameters');
        addLine('Initial point', `(${params.x0}, ${params.y0})`);
        addLine('Learning rate', params.learningRate);
        addLine('Max iterations', params.iterations);
        addLine('Epsilon', params.epsilon);

        addSection('3. Function analysis');
        addLine('Extremum type', analysis.type);
        addLine(
            'Hessian matrix',
            `[[${formatNumber(analysis.hessian.h11)}, ${formatNumber(analysis.hessian.h12)}], [${formatNumber(analysis.hessian.h21)}, ${formatNumber(analysis.hessian.h22)}]]`
        );
        addLine(
            'Eigenvalues',
            `lambda1=${formatNumber(analysis.eigen.lambda1)}, lambda2=${formatNumber(analysis.eigen.lambda2)}`
        );
        addLine('Learning rate analysis', lrAnalysis.text);

        addSection('4. Result');
        addLine('Steps count', stepNumber);
        addLine('Final point', `(${formatNumber(currentPoint.x)}, ${formatNumber(currentPoint.y)})`);
        addLine('Final function value', formatNumber(calculateFunctionValue(currentPoint, params)));

        const finalGradient = calculateGradient(currentPoint, params);
        addLine('Gradient norm', formatNumber(gradientNorm(finalGradient)));

        pdf.addPage();
        y = 15;
        addSection('5. 2D plot');

        const plot2dImage = await Plotly.toImage('plot2d', {
            format: 'png',
            width: 1000,
            height: 700,
            scale: 2
        });

        pdf.addImage(plot2dImage, 'PNG', 10, y, pageWidth - 20, 120);

        pdf.addPage();
        y = 15;
        addSection('6. 3D plot');

        const plot3dImage = await Plotly.toImage('plot3d', {
            format: 'png',
            width: 1000,
            height: 700,
            scale: 2
        });

        pdf.addImage(plot3dImage, 'PNG', 10, y, pageWidth - 20, 120);

        pdf.addPage();
        y = 15;
        addSection('7. Iteration table');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.text('step', 15, y);
        pdf.text('x', 35, y);
        pdf.text('y', 65, y);
        pdf.text('grad_x', 95, y);
        pdf.text('grad_y', 125, y);
        pdf.text('f(x,y)', 155, y);
        y += 6;

        pdf.setFont('helvetica', 'normal');

        trajectory.forEach((point, index) => {
            if (y > pageHeight - 12) {
                pdf.addPage();
                y = 15;
            }

            const gradient = calculateGradient(point, params);
            const value = calculateFunctionValue(point, params);

            pdf.text(String(index), 15, y);
            pdf.text(formatNumber(point.x), 35, y);
            pdf.text(formatNumber(point.y), 65, y);
            pdf.text(formatNumber(gradient.gx), 95, y);
            pdf.text(formatNumber(gradient.gy), 125, y);
            pdf.text(formatNumber(value), 155, y);

            y += 6;
        });

        pdf.save(`gradient_descent_report_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.pdf`);

        showMessage('PDF-отчёт экспортирован.');
    } catch (error) {
        console.error(error);
        showMessage('Ошибка при формировании PDF-отчёта.');
    }
}

function setInitialPointFromGraph(x, y) {
    const xInput = document.getElementById('x0');
    const yInput = document.getElementById('y0');

    if (!xInput || !yInput) {
        return;
    }

    xInput.value = Number(x).toFixed(4);
    yInput.value = Number(y).toFixed(4);

    initializeDescent();

    showMessage('Начальная точка изменена мышкой на графике.');
}

function enableStartPointMouseControl() {
    const plotElement = document.getElementById('plot2d');

    if (!plotElement || plotElement.dataset.mouseControlEnabled === '1') {
        return;
    }

    plotElement.dataset.mouseControlEnabled = '1';

    plotElement.on('plotly_click', function (eventData) {
        if (!eventData || !eventData.points || eventData.points.length === 0) {
            return;
        }

        const point = eventData.points[0];

        if (typeof point.x === 'number' && typeof point.y === 'number') {
            setInitialPointFromGraph(point.x, point.y);
        }
    });
}

document.addEventListener('DOMContentLoaded', function () {
    const panel = document.querySelector('.panel');

    panel.innerHTML = `
        <div class="section">
            <h3>Параметры функции</h3>
            <div class="inputs-grid">
                <div>
                    <label for="a">a</label>
                    <input id="a" type="number" step="any" value="1">
                </div>
                <div>
                    <label for="b">b</label>
                    <input id="b" type="number" step="any" value="1">
                </div>
                <div>
                    <label for="c">c</label>
                    <input id="c" type="number" step="any" value="0">
                </div>
                <div>
                    <label for="d">d</label>
                    <input id="d" type="number" step="any" value="0">
                </div>
                <div>
                    <label for="e">e</label>
                    <input id="e" type="number" step="any" value="0">
                </div>
                <div>
                    <label for="k">k</label>
                    <input id="k" type="number" step="any" value="0">
                </div>
            </div>
        </div>

        <div class="section">
            <h3>Начальная точка</h3>
            <div class="inputs-grid">
                <div>
                    <label for="x0">x₀</label>
                    <input id="x0" type="number" step="any" value="3">
                </div>
                <div>
                    <label for="y0">y₀</label>
                    <input id="y0" type="number" step="any" value="3">
                </div>
            </div>
        </div>

        <div class="section">
            <h3>Параметры алгоритма</h3>
            <div class="single-column">
                <div>
                    <label for="learning_rate">Шаг обучения</label>
                    <input id="learning_rate" type="number" step="any" value="0.1">
                </div>
                <div>
                    <label for="iterations">Максимум итераций</label>
                    <input id="iterations" type="number" step="1" value="20">
                </div>
                <div>
                    <label for="epsilon">Точность</label>
                    <input id="epsilon" type="number" step="any" value="0.001">
                </div>
            </div>
        </div>

        <div class="section">
            <h3>Управление</h3>
            <div class="buttons">
                <button id="buildBtn" class="full">Построить</button>
                <button id="stepBtn">Шаг</button>
                <button id="autoBtn" class="secondary">Авто</button>
                <button id="runAllBtn">До конца</button>
                <button id="pauseBtn" class="gray">Пауза</button>
                <button id="resetBtn" class="gray">Сброс</button>
                <button id="saveBtn" class="full">Сохранить результат</button>
                <button id="printBtn" class="gray">Печать</button>
                <button id="csvBtn" class="secondary">CSV</button>
                <button id="pdfBtn" class="full">PDF-отчёт</button>
            </div>
        </div>
    `;

    document.getElementById('buildBtn').addEventListener('click', initializeDescent);
    document.getElementById('stepBtn').addEventListener('click', doStep);
    document.getElementById('runAllBtn').addEventListener('click', runAllSteps);
    document.getElementById('autoBtn').addEventListener('click', startAutoMode);

    document.getElementById('pauseBtn').addEventListener('click', () => {
        stopAutoMode();
        stopReason = 'manual_stop';
        showMessage('Автоматический режим остановлен.');
    });

    document.getElementById('resetBtn').addEventListener('click', resetDescent);
    document.getElementById('saveBtn').addEventListener('click', saveRun);
    document.getElementById('printBtn').addEventListener('click', printResults);
    document.getElementById('csvBtn').addEventListener('click', exportToCSV);
    document.getElementById('pdfBtn').addEventListener('click', exportToPDF);

    const repeatAutoBtn = document.getElementById('repeatAutoBtn');

    if (repeatAutoBtn) {
        repeatAutoBtn.addEventListener('click', () => {
            if (initializeDescent()) {
                runAllSteps();
            }
        });
    }

    const historyBtn = document.getElementById('historyBtn');

    if (historyBtn) {
        historyBtn.addEventListener('click', () => {
            window.location.href = '/history/';
        });
    }

    fillParamsFromQuery();

    if (autoStartIfNeeded()) {
        if (initializeDescent()) {
            runAllSteps();
        }
    } else {
        initializeDescent();
    }

    enableStartPointMouseControl();
});