function getNumberValue(id) {
    return parseFloat(document.getElementById(id).value);
}

function getParams() {
    return {
        a: getNumberValue('a'),
        b: getNumberValue('b'),
        c: getNumberValue('c'),
        d: getNumberValue('d'),
        e: getNumberValue('e'),
        k: getNumberValue('k'),
        x0: getNumberValue('x0'),
        y0: getNumberValue('y0'),
        learningRate: getNumberValue('learning_rate'),
        iterations: parseInt(document.getElementById('iterations').value, 10),
        epsilon: getNumberValue('epsilon')
    };
}

function formatNumber(value) {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return '-';
    }

    return Number(value).toFixed(4);
}

function validateParams(params) {
    const errors = [];

    const numericParams = ['a', 'b', 'c', 'd', 'e', 'k', 'x0', 'y0', 'learningRate', 'epsilon'];

    for (const param of numericParams) {
        if (Number.isNaN(params[param])) {
            errors.push(`Параметр ${param} имеет неверное значение`);
        }
    }

    if (Number.isNaN(params.iterations)) {
        errors.push('Максимум итераций должно быть целым числом');
    } else if (!Number.isInteger(params.iterations)) {
        errors.push('Максимум итераций должно быть целым числом');
    } else if (params.iterations <= 0) {
        errors.push('Максимум итераций должно быть положительным числом');
    }

    if (params.learningRate <= 0) {
        errors.push('Шаг обучения должен быть положительным числом');
    } else if (params.learningRate > 10) {
        errors.push('Шаг обучения слишком большой (максимум 10)');
    }

    if (params.epsilon <= 0) {
        errors.push('Точность должна быть положительным числом');
    }

    return errors;
}

function updateInfo(currentPoint, stepNumber, params) {
    if (!currentPoint) {
        resetInfo();
        return;
    }

    const gradient = calculateGradient(currentPoint, params);
    const funcValue = calculateFunctionValue(currentPoint, params);
    const norm = gradientNorm(gradient);
    const analytical = calculateAnalyticalMinimum(params);
    const error = calculateError(currentPoint, analytical);

    let logGradNorm = null;

    if (norm > 0) {
        logGradNorm = Math.log10(norm);
    }

    let valueError = null;

    if (analytical && analytical.hasStrictMinimum) {
        valueError = Math.abs(funcValue - analytical.value);
    }

    document.getElementById('stepNumber').textContent = stepNumber;
    document.getElementById('currentX').textContent = formatNumber(currentPoint.x);
    document.getElementById('currentY').textContent = formatNumber(currentPoint.y);
    document.getElementById('currentF').textContent = formatNumber(funcValue);
    document.getElementById('gradX').textContent = formatNumber(gradient.gx);
    document.getElementById('gradY').textContent = formatNumber(gradient.gy);

    const normElement = document.getElementById('gradNorm');
    if (normElement) {
        normElement.textContent = formatNumber(norm);
    }

    const logElement = document.getElementById('logGradNorm');
    if (logElement) {
        logElement.textContent = logGradNorm !== null ? formatNumber(logGradNorm) : '—';
    }

    const errorElement = document.getElementById('errorValue');
    if (errorElement) {
        errorElement.textContent = error !== null ? formatNumber(error) : '—';
    }

    const valueErrorElement = document.getElementById('valueError');
    if (valueErrorElement) {
        valueErrorElement.textContent = valueError !== null ? formatNumber(valueError) : '—';
    }

    const functionAnalysis = analyzeQuadraticFunction(params);
    const learningRateAnalysis = getLearningRateAnalysis(params);

    const extremumElement = document.getElementById('extremumType');
    const hessianElement = document.getElementById('hessianMatrix');
    const eigenElement = document.getElementById('eigenValues');
    const learningRateStatusElement = document.getElementById('learningRateStatus');
    const learningRateInput = document.getElementById('learning_rate');

    if (extremumElement) {
        extremumElement.textContent = functionAnalysis.type;
    }

    if (hessianElement) {
        hessianElement.textContent =
            `[[${formatNumber(functionAnalysis.hessian.h11)}, ${formatNumber(functionAnalysis.hessian.h12)}], ` +
            `[${formatNumber(functionAnalysis.hessian.h21)}, ${formatNumber(functionAnalysis.hessian.h22)}]]`;
    }

    if (eigenElement) {
        eigenElement.textContent =
            `λ₁=${formatNumber(functionAnalysis.eigen.lambda1)}, λ₂=${formatNumber(functionAnalysis.eigen.lambda2)}`;
    }

    if (learningRateStatusElement) {
        learningRateStatusElement.textContent = learningRateAnalysis.text;
        learningRateStatusElement.classList.toggle('text-danger', learningRateAnalysis.isBad);
    }

    if (learningRateInput) {
        learningRateInput.classList.toggle('input-warning', learningRateAnalysis.isBad);
    }
}

function resetInfo() {
    document.getElementById('stepNumber').textContent = '0';
    document.getElementById('currentX').textContent = '-';
    document.getElementById('currentY').textContent = '-';
    document.getElementById('currentF').textContent = '-';
    document.getElementById('gradX').textContent = '-';
    document.getElementById('gradY').textContent = '-';

    const normElement = document.getElementById('gradNorm');
    if (normElement) {
        normElement.textContent = '-';
    }

    const logElement = document.getElementById('logGradNorm');
    if (logElement) {
        logElement.textContent = '-';
    }

    const errorElement = document.getElementById('errorValue');
    if (errorElement) {
        errorElement.textContent = '-';
    }

    const valueErrorElement = document.getElementById('valueError');
    if (valueErrorElement) {
        valueErrorElement.textContent = '-';
    }

    const extremumElement = document.getElementById('extremumType');
    const hessianElement = document.getElementById('hessianMatrix');
    const eigenElement = document.getElementById('eigenValues');
    const learningRateStatusElement = document.getElementById('learningRateStatus');
    const learningRateInput = document.getElementById('learning_rate');

    if (extremumElement) {
        extremumElement.textContent = '-';
    }

    if (hessianElement) {
        hessianElement.textContent = '-';
    }

    if (eigenElement) {
        eigenElement.textContent = '-';
    }

    if (learningRateStatusElement) {
        learningRateStatusElement.textContent = '-';
        learningRateStatusElement.classList.remove('text-danger');
    }

    if (learningRateInput) {
        learningRateInput.classList.remove('input-warning');
    }
}

function showMessage(text) {
    const note = document.getElementById('statusText');

    if (note) {
        note.textContent = text;
    }
}

function getCSRFToken() {
    const cookie = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrftoken='));

    return cookie ? cookie.split('=')[1] : '';
}

function fillParamsFromQuery() {
    const query = new URLSearchParams(window.location.search);

    const ids = [
        'a',
        'b',
        'c',
        'd',
        'e',
        'k',
        'x0',
        'y0',
        'learning_rate',
        'iterations',
        'epsilon'
    ];

    ids.forEach(id => {
        const value = query.get(id);

        if (value !== null) {
            const input = document.getElementById(id);

            if (input) {
                input.value = value;
            }
        }
    });

    const exampleTitle = query.get('example_title');

    if (exampleTitle) {
        showMessage(`Загружен учебный пример: ${exampleTitle}`);
    }
}

function autoStartIfNeeded() {
    const query = new URLSearchParams(window.location.search);

    return query.get('autorun') === '1';
}