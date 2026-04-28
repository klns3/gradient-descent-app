function f(x, y, a, b, c, d, e, k) {
    return a * x * x + b * y * y + c * x * y + d * x + e * y + k;
}

function gradX(x, y, a, c, d) {
    return 2 * a * x + c * y + d;
}

function gradY(x, y, b, c, e) {
    return 2 * b * y + c * x + e;
}

function calculateGradient(point, params) {
    return {
        gx: gradX(point.x, point.y, params.a, params.c, params.d),
        gy: gradY(point.x, point.y, params.b, params.c, params.e)
    };
}

function calculateFunctionValue(point, params) {
    return f(
        point.x,
        point.y,
        params.a,
        params.b,
        params.c,
        params.d,
        params.e,
        params.k
    );
}

function makeGradientStep(point, params) {
    const gradient = calculateGradient(point, params);

    return {
        x: point.x - params.learningRate * gradient.gx,
        y: point.y - params.learningRate * gradient.gy
    };
}

function gradientNorm(gradient) {
    return Math.sqrt(gradient.gx * gradient.gx + gradient.gy * gradient.gy);
}

function calculateError(point, analytical) {
    if (!analytical || !analytical.hasStrictMinimum) {
        return null;
    }

    return Math.sqrt(
        (point.x - analytical.x) ** 2 +
        (point.y - analytical.y) ** 2
    );
}

function calculateHessian(params) {
    return {
        h11: 2 * params.a,
        h12: params.c,
        h21: params.c,
        h22: 2 * params.b
    };
}

function calculateHessianEigenvalues(params) {
    const hessian = calculateHessian(params);

    const trace = hessian.h11 + hessian.h22;
    const determinant = hessian.h11 * hessian.h22 - hessian.h12 * hessian.h21;

    const discriminant = Math.sqrt(Math.max(0, trace * trace - 4 * determinant));

    return {
        lambda1: (trace + discriminant) / 2,
        lambda2: (trace - discriminant) / 2
    };
}

function analyzeQuadraticFunction(params) {
    const hessian = calculateHessian(params);
    const eigen = calculateHessianEigenvalues(params);

    const determinant = 4 * params.a * params.b - params.c * params.c;

    let type = 'Нет экстремума';
    let explanation = 'Матрица Гессе не является положительно определённой.';

    if (determinant > 0 && params.a > 0) {
        type = 'Минимум';
        explanation = 'Функция имеет строгий минимум.';
    } else if (determinant < 0) {
        type = 'Седловая точка';
        explanation = 'Функция имеет седловую точку.';
    } else if (determinant > 0 && params.a < 0) {
        type = 'Максимум';
        explanation = 'Функция имеет максимум, а не минимум.';
    }

    return {
        type,
        explanation,
        determinant,
        hessian,
        eigen
    };
}

function getLearningRateAnalysis(params) {
    const analysis = analyzeQuadraticFunction(params);
    const eigen = analysis.eigen;

    const lambdaMax = Math.max(eigen.lambda1, eigen.lambda2);

    if (analysis.type !== 'Минимум') {
        return {
            isBad: true,
            text: 'Для этой функции строгий минимум не гарантирован.'
        };
    }

    if (lambdaMax <= 0) {
        return {
            isBad: true,
            text: 'Невозможно оценить устойчивый шаг обучения.'
        };
    }

    const maxStableRate = 2 / lambdaMax;

    if (params.learningRate >= maxStableRate) {
        return {
            isBad: true,
            text: `Шаг обучения слишком большой. Рекомендуется меньше ${formatNumber(maxStableRate)}.`
        };
    }

    return {
        isBad: false,
        text: `Шаг обучения допустим. Предельное значение ≈ ${formatNumber(maxStableRate)}.`
    };
}