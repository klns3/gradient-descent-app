import json
from urllib.parse import urlencode

from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from .models import Example, Run, Step


@login_required
def home(request):
    return render(request, 'main/index.html')

@login_required
def theory(request):
    return render(request, 'main/theory.html')

def login_view(request):
    if request.user.is_authenticated:
        return redirect('home')

    form = AuthenticationForm(request, data=request.POST or None)

    if request.method == 'POST':
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            return redirect('home')
        messages.error(request, 'Неверное имя пользователя или пароль.')

    return render(request, 'main/login.html', {'form': form})


def register_view(request):
    if request.user.is_authenticated:
        return redirect('home')

    form = UserCreationForm(request.POST or None)

    if request.method == 'POST':
        if form.is_valid():
            user = form.save()
            login(request, user)
            messages.success(request, 'Регистрация выполнена успешно.')
            return redirect('home')
        messages.error(request, 'Проверьте корректность введённых данных.')

    return render(request, 'main/register.html', {'form': form})


@login_required
@require_POST
def save_run(request):
    try:
        data = json.loads(request.body)

        run = Run.objects.create(
            user=request.user,
            a=data['a'],
            b=data['b'],
            c=data['c'],
            d=data['d'],
            e=data['e'],
            k=data['k'],
            x0=data['x0'],
            y0=data['y0'],
            learning_rate=data['learning_rate'],
            max_iterations=data['max_iterations'],
            epsilon=data['epsilon'],
            final_x=data['final_x'],
            final_y=data['final_y'],
            final_value=data['final_value'],
            final_grad_x=data.get('final_grad_x'),
            final_grad_y=data.get('final_grad_y'),
            final_grad_norm=data.get('final_grad_norm'),
            final_log_grad_norm=data.get('final_log_grad_norm'),

            error_to_minimum=data.get('error_to_minimum'),
            error_by_value=data.get('error_by_value'),

            extremum_type=data.get('extremum_type'),

            hessian_11=data.get('hessian_11'),
            hessian_12=data.get('hessian_12'),
            hessian_21=data.get('hessian_21'),
            hessian_22=data.get('hessian_22'),

            lambda_1=data.get('lambda_1'),
            lambda_2=data.get('lambda_2'),

            learning_rate_analysis=data.get('learning_rate_analysis'),
            steps_count=data['steps_count'],
            status=data.get('status', 'completed'),
            stop_reason=data.get('stop_reason')
        )

        steps = data.get('steps', [])

        for step_data in steps:
            Step.objects.create(
                run=run,
                step_number=step_data['step_number'],
                x=step_data['x'],
                y=step_data['y'],
                grad_x=step_data['grad_x'],
                grad_y=step_data['grad_y'],
                function_value=step_data['function_value']
            )

        return JsonResponse({
            'status': 'ok',
            'run_id': run.id
        })

    except Exception as error:
        return JsonResponse({
            'status': 'error',
            'message': str(error)
        }, status=500)


@login_required
def history_list(request):
    runs = (
        Run.objects
        .select_related('user')
        .prefetch_related('steps')
        .filter(user=request.user)
        .order_by('-created_at')
    )

    prepared_runs = []

    for run in runs:
        steps_data = [
            {
                'step_number': step.step_number,
                'x': step.x,
                'y': step.y,
                'function_value': step.function_value,
            }
            for step in run.steps.all().order_by('step_number')
        ]

        params_data = {
            'a': run.a,
            'b': run.b,
            'c': run.c,
            'd': run.d,
            'e': run.e,
            'k': run.k,
            'x0': run.x0,
            'y0': run.y0,
            'learning_rate': run.learning_rate,
            'max_iterations': run.max_iterations,
            'epsilon': run.epsilon,
        }

        repeat_query = urlencode({
            'a': run.a,
            'b': run.b,
            'c': run.c,
            'd': run.d,
            'e': run.e,
            'k': run.k,
            'x0': run.x0,
            'y0': run.y0,
            'learning_rate': run.learning_rate,
            'iterations': run.max_iterations,
            'epsilon': run.epsilon,
        })

        prepared_runs.append({
            'obj': run,
            'steps_json': json.dumps(steps_data),
            'params_json': json.dumps(params_data),
            'repeat_query': repeat_query,
        })

    return render(request, 'main/history.html', {'runs': prepared_runs})


@login_required
def history_detail(request, run_id):
    run = get_object_or_404(
        Run.objects.select_related('user'),
        id=run_id,
        user=request.user
    )

    steps = list(run.steps.all().order_by('step_number'))

    query_string = urlencode({
        'a': run.a,
        'b': run.b,
        'c': run.c,
        'd': run.d,
        'e': run.e,
        'k': run.k,
        'x0': run.x0,
        'y0': run.y0,
        'learning_rate': run.learning_rate,
        'iterations': run.max_iterations,
        'epsilon': run.epsilon,
    })

    steps_plot_data = [
        {
            'step_number': step.step_number,
            'x': step.x,
            'y': step.y,
            'function_value': step.function_value,
        }
        for step in steps
    ]

    params_data = {
        'a': run.a,
        'b': run.b,
        'c': run.c,
        'd': run.d,
        'e': run.e,
        'k': run.k,
        'x0': run.x0,
        'y0': run.y0,
        'learning_rate': run.learning_rate,
        'max_iterations': run.max_iterations,
        'epsilon': run.epsilon,
    }

    context = {
        'run': run,
        'steps': steps,
        'repeat_query': query_string,
        'steps_json': json.dumps(steps_plot_data),
        'params_json': json.dumps(params_data),
    }

    return render(request, 'main/history_detail.html', context)


@login_required
@require_POST
def delete_run(request, run_id):
    run = get_object_or_404(Run, id=run_id, user=request.user)
    run.delete()
    messages.success(request, 'Запуск удалён.')
    return redirect('history_list')


@login_required
def compare_runs(request):
    user_runs = (
        Run.objects
        .filter(user=request.user)
        .prefetch_related('steps')
        .order_by('-created_at')
    )

    run_1_id = request.GET.get('run_1')
    run_2_id = request.GET.get('run_2')

    selected_runs = []

    if run_1_id and run_2_id and run_1_id != run_2_id:
        selected_queryset = (
            Run.objects
            .filter(user=request.user, id__in=[run_1_id, run_2_id])
            .prefetch_related('steps')
        )

        selected_map = {str(run.id): run for run in selected_queryset}

        for selected_id in [run_1_id, run_2_id]:
            run = selected_map.get(str(selected_id))

            if not run:
                continue

            steps = list(run.steps.all().order_by('step_number'))

            selected_runs.append({
                'id': run.id,
                'created_at': run.created_at.strftime('%d.%m.%Y %H:%M'),
                'status': run.get_status_display(),
                'stop_reason': run.get_stop_reason_display() if run.stop_reason else '—',
                'steps_count': run.steps_count,
                'final_value': run.final_value,
                'final_x': run.final_x,
                'final_y': run.final_y,
                'learning_rate': run.learning_rate,
                'max_iterations': run.max_iterations,
                'epsilon': run.epsilon,
                'params': {
                    'a': run.a,
                    'b': run.b,
                    'c': run.c,
                    'd': run.d,
                    'e': run.e,
                    'k': run.k,
                    'x0': run.x0,
                    'y0': run.y0,
                    'learning_rate': run.learning_rate,
                    'max_iterations': run.max_iterations,
                    'epsilon': run.epsilon,
                },
                'steps': [
                    {
                        'step_number': step.step_number,
                        'x': step.x,
                        'y': step.y,
                        'grad_x': step.grad_x,
                        'grad_y': step.grad_y,
                        'function_value': step.function_value,
                    }
                    for step in steps
                ]
            })

    context = {
        'runs': user_runs,
        'selected_runs_json': json.dumps(selected_runs),
        'run_1_id': int(run_1_id) if run_1_id else None,
        'run_2_id': int(run_2_id) if run_2_id else None,
        'same_run_error': run_1_id and run_2_id and run_1_id == run_2_id,
    }

    return render(request, 'main/compare.html', context)


@login_required
def examples_list(request):
    examples = Example.objects.all().order_by('title')

    prepared_examples = []

    for example in examples:
        query_string = urlencode({
            'a': example.a,
            'b': example.b,
            'c': example.c,
            'd': example.d,
            'e': example.e,
            'k': example.k,
            'x0': example.x0,
            'y0': example.y0,
            'learning_rate': example.learning_rate,
            'iterations': example.max_iterations,
            'epsilon': example.epsilon,
            'example_title': example.title,
        })

        prepared_examples.append({
            'obj': example,
            'query': query_string,
        })

    return render(request, 'main/examples.html', {'examples': prepared_examples})