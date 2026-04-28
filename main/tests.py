from django.test import TestCase

# Create your tests here.
import json

from django.contrib.auth.models import User
from django.db import IntegrityError
from django.test import TestCase
from django.urls import reverse

from .models import Example, Run, Step


class BaseTestCase(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='student',
            password='StrongPassword123'
        )

        self.other_user = User.objects.create_user(
            username='other_student',
            password='StrongPassword123'
        )

    def login_user(self):
        self.client.login(username='student', password='StrongPassword123')

    def create_run(self, user=None):
        return Run.objects.create(
            user=user or self.user,
            a=1,
            b=1,
            c=0,
            d=0,
            e=0,
            k=0,
            x0=5,
            y0=5,
            learning_rate=0.1,
            max_iterations=100,
            epsilon=0.001,
            final_x=0.01,
            final_y=0.01,
            final_value=0.0002,
            final_grad_x=0.02,
            final_grad_y=0.02,
            final_grad_norm=0.028284,
            final_log_grad_norm=-1.548,
            error_to_minimum=0.014142,
            error_by_value=0.0002,
            extremum_type='Минимум',
            hessian_11=2,
            hessian_12=0,
            hessian_21=0,
            hessian_22=2,
            lambda_1=2,
            lambda_2=2,
            learning_rate_analysis='Шаг обучения корректный.',
            steps_count=2,
            status='completed',
            stop_reason='epsilon_reached'
        )

    def create_steps(self, run):
        Step.objects.create(
            run=run,
            step_number=0,
            x=5,
            y=5,
            grad_x=10,
            grad_y=10,
            function_value=50
        )

        Step.objects.create(
            run=run,
            step_number=1,
            x=4,
            y=4,
            grad_x=8,
            grad_y=8,
            function_value=32
        )


class ModelTests(BaseTestCase):
    def test_create_run_with_all_important_fields(self):
        run = self.create_run()

        self.assertEqual(Run.objects.count(), 1)
        self.assertEqual(run.user, self.user)
        self.assertEqual(run.a, 1)
        self.assertEqual(run.b, 1)
        self.assertEqual(run.learning_rate, 0.1)
        self.assertEqual(run.status, 'completed')
        self.assertEqual(run.stop_reason, 'epsilon_reached')
        self.assertEqual(run.extremum_type, 'Минимум')
        self.assertEqual(run.steps_count, 2)
        self.assertEqual(str(run).startswith('Запуск #'), True)

    def test_create_step_for_run(self):
        run = self.create_run()

        step = Step.objects.create(
            run=run,
            step_number=1,
            x=4,
            y=4,
            grad_x=8,
            grad_y=8,
            function_value=32
        )

        self.assertEqual(Step.objects.count(), 1)
        self.assertEqual(step.run, run)
        self.assertEqual(step.step_number, 1)
        self.assertEqual(step.x, 4)
        self.assertEqual(step.function_value, 32)
        self.assertEqual(str(step), f'Шаг 1 для запуска #{run.id}')

    def test_step_numbers_must_be_unique_inside_one_run(self):
        run = self.create_run()

        Step.objects.create(
            run=run,
            step_number=1,
            x=4,
            y=4,
            grad_x=8,
            grad_y=8,
            function_value=32
        )

        with self.assertRaises(IntegrityError):
            Step.objects.create(
                run=run,
                step_number=1,
                x=3,
                y=3,
                grad_x=6,
                grad_y=6,
                function_value=18
            )

    def test_same_step_number_allowed_for_different_runs(self):
        run_1 = self.create_run(user=self.user)
        run_2 = self.create_run(user=self.other_user)

        Step.objects.create(
            run=run_1,
            step_number=1,
            x=4,
            y=4,
            grad_x=8,
            grad_y=8,
            function_value=32
        )

        Step.objects.create(
            run=run_2,
            step_number=1,
            x=2,
            y=2,
            grad_x=4,
            grad_y=4,
            function_value=8
        )

        self.assertEqual(Step.objects.count(), 2)

    def test_delete_run_deletes_related_steps(self):
        run = self.create_run()
        self.create_steps(run)

        self.assertEqual(Step.objects.count(), 2)

        run.delete()

        self.assertEqual(Run.objects.count(), 0)
        self.assertEqual(Step.objects.count(), 0)

    def test_create_example(self):
        example = Example.objects.create(
            title='Тестовый пример',
            description='Пример для проверки модели.',
            a=1,
            b=2,
            c=0,
            d=0,
            e=0,
            k=0,
            x0=5,
            y0=5,
            learning_rate=0.1,
            max_iterations=100,
            epsilon=0.001,
            category='basic'
        )

        self.assertEqual(Example.objects.count(), 1)
        self.assertEqual(str(example), 'Тестовый пример')
        self.assertEqual(example.category, 'basic')


class AuthAndPageAccessTests(BaseTestCase):
    def test_home_requires_login(self):
        response = self.client.get(reverse('home'))

        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse('login'), response.url)

    def test_history_requires_login(self):
        response = self.client.get(reverse('history_list'))

        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse('login'), response.url)

    def test_compare_requires_login(self):
        response = self.client.get(reverse('compare_runs'))

        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse('login'), response.url)

    def test_examples_requires_login(self):
        response = self.client.get(reverse('examples_list'))

        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse('login'), response.url)

    def test_logged_user_can_open_home(self):
        self.login_user()

        response = self.client.get(reverse('home'))

        self.assertEqual(response.status_code, 200)

    def test_logged_user_can_open_history(self):
        self.login_user()

        response = self.client.get(reverse('history_list'))

        self.assertEqual(response.status_code, 200)

    def test_login_page_opens_for_anonymous_user(self):
        response = self.client.get(reverse('login'))

        self.assertEqual(response.status_code, 200)

    def test_register_page_opens_for_anonymous_user(self):
        response = self.client.get(reverse('register'))

        self.assertEqual(response.status_code, 200)


class SaveRunViewTests(BaseTestCase):
    def get_payload(self):
        return {
            'a': 1,
            'b': 1,
            'c': 0,
            'd': 0,
            'e': 0,
            'k': 0,
            'x0': 5,
            'y0': 5,
            'learning_rate': 0.1,
            'max_iterations': 100,
            'epsilon': 0.001,

            'final_x': 4,
            'final_y': 4,
            'final_value': 32,

            'final_grad_x': 8,
            'final_grad_y': 8,
            'final_grad_norm': 11.3137,
            'final_log_grad_norm': 1.0536,

            'error_to_minimum': 5.6568,
            'error_by_value': 32,

            'extremum_type': 'Минимум',

            'hessian_11': 2,
            'hessian_12': 0,
            'hessian_21': 0,
            'hessian_22': 2,

            'lambda_1': 2,
            'lambda_2': 2,

            'learning_rate_analysis': 'Шаг обучения находится в допустимом диапазоне.',
            'steps_count': 2,
            'status': 'completed',
            'stop_reason': 'max_iterations',

            'steps': [
                {
                    'step_number': 0,
                    'x': 5,
                    'y': 5,
                    'grad_x': 10,
                    'grad_y': 10,
                    'function_value': 50
                },
                {
                    'step_number': 1,
                    'x': 4,
                    'y': 4,
                    'grad_x': 8,
                    'grad_y': 8,
                    'function_value': 32
                }
            ]
        }

    def test_save_run_requires_login(self):
        response = self.client.post(
            reverse('save_run'),
            data=json.dumps(self.get_payload()),
            content_type='application/json'
        )

        self.assertEqual(response.status_code, 302)
        self.assertEqual(Run.objects.count(), 0)
        self.assertEqual(Step.objects.count(), 0)

    def test_save_run_requires_post_method(self):
        self.login_user()

        response = self.client.get(reverse('save_run'))

        self.assertEqual(response.status_code, 405)

    def test_save_run_creates_run_and_steps(self):
        self.login_user()

        response = self.client.post(
            reverse('save_run'),
            data=json.dumps(self.get_payload()),
            content_type='application/json'
        )

        self.assertEqual(response.status_code, 200)

        response_data = response.json()

        self.assertEqual(response_data['status'], 'ok')
        self.assertIn('run_id', response_data)

        self.assertEqual(Run.objects.count(), 1)
        self.assertEqual(Step.objects.count(), 2)

        run = Run.objects.get()

        self.assertEqual(run.user, self.user)
        self.assertEqual(run.a, 1)
        self.assertEqual(run.b, 1)
        self.assertEqual(run.final_x, 4)
        self.assertEqual(run.final_y, 4)
        self.assertEqual(run.final_value, 32)
        self.assertEqual(run.final_grad_x, 8)
        self.assertEqual(run.final_grad_y, 8)
        self.assertEqual(run.final_grad_norm, 11.3137)
        self.assertEqual(run.extremum_type, 'Минимум')
        self.assertEqual(run.hessian_11, 2)
        self.assertEqual(run.hessian_22, 2)
        self.assertEqual(run.lambda_1, 2)
        self.assertEqual(run.lambda_2, 2)
        self.assertEqual(run.steps_count, 2)
        self.assertEqual(run.status, 'completed')
        self.assertEqual(run.stop_reason, 'max_iterations')

        first_step = run.steps.order_by('step_number').first()
        last_step = run.steps.order_by('step_number').last()

        self.assertEqual(first_step.step_number, 0)
        self.assertEqual(first_step.x, 5)
        self.assertEqual(first_step.y, 5)
        self.assertEqual(first_step.function_value, 50)

        self.assertEqual(last_step.step_number, 1)
        self.assertEqual(last_step.x, 4)
        self.assertEqual(last_step.y, 4)
        self.assertEqual(last_step.function_value, 32)

    def test_save_run_returns_error_for_invalid_json(self):
        self.login_user()

        response = self.client.post(
            reverse('save_run'),
            data='this is not json',
            content_type='application/json'
        )

        self.assertEqual(response.status_code, 500)
        self.assertEqual(Run.objects.count(), 0)
        self.assertEqual(Step.objects.count(), 0)

        response_data = response.json()

        self.assertEqual(response_data['status'], 'error')
        self.assertIn('message', response_data)

    def test_save_run_returns_error_if_required_field_missing(self):
        self.login_user()

        payload = self.get_payload()
        del payload['final_value']

        response = self.client.post(
            reverse('save_run'),
            data=json.dumps(payload),
            content_type='application/json'
        )

        self.assertEqual(response.status_code, 500)
        self.assertEqual(Run.objects.count(), 0)
        self.assertEqual(Step.objects.count(), 0)

        response_data = response.json()

        self.assertEqual(response_data['status'], 'error')


class HistoryAndAccessTests(BaseTestCase):
    def test_history_shows_only_current_user_runs(self):
        own_run = self.create_run(user=self.user)
        other_run = self.create_run(user=self.other_user)

        self.login_user()

        response = self.client.get(reverse('history_list'))

        self.assertEqual(response.status_code, 200)

        runs = response.context['runs']
        run_ids = [item['obj'].id for item in runs]

        self.assertIn(own_run.id, run_ids)
        self.assertNotIn(other_run.id, run_ids)

    def test_history_detail_opens_own_run(self):
        run = self.create_run(user=self.user)
        self.create_steps(run)

        self.login_user()

        response = self.client.get(reverse('history_detail', args=[run.id]))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context['run'], run)
        self.assertEqual(len(response.context['steps']), 2)

    def test_history_detail_forbidden_for_other_user_run(self):
        other_run = self.create_run(user=self.other_user)

        self.login_user()

        response = self.client.get(reverse('history_detail', args=[other_run.id]))

        self.assertEqual(response.status_code, 404)

    def test_delete_own_run(self):
        run = self.create_run(user=self.user)
        self.create_steps(run)

        self.login_user()

        response = self.client.post(reverse('delete_run', args=[run.id]))

        self.assertEqual(response.status_code, 302)
        self.assertRedirects(response, reverse('history_list'))
        self.assertEqual(Run.objects.count(), 0)
        self.assertEqual(Step.objects.count(), 0)

    def test_cannot_delete_other_user_run(self):
        other_run = self.create_run(user=self.other_user)
        self.create_steps(other_run)

        self.login_user()

        response = self.client.post(reverse('delete_run', args=[other_run.id]))

        self.assertEqual(response.status_code, 404)
        self.assertEqual(Run.objects.count(), 1)
        self.assertEqual(Step.objects.count(), 2)

    def test_delete_run_requires_post_method(self):
        run = self.create_run(user=self.user)

        self.login_user()

        response = self.client.get(reverse('delete_run', args=[run.id]))

        self.assertEqual(response.status_code, 405)
        self.assertEqual(Run.objects.count(), 1)


class CompareRunsTests(BaseTestCase):
    def test_compare_page_opens_for_logged_user(self):
        self.login_user()

        response = self.client.get(reverse('compare_runs'))

        self.assertEqual(response.status_code, 200)

    def test_compare_page_does_not_crash_with_own_runs(self):
        run_1 = self.create_run(user=self.user)
        run_2 = self.create_run(user=self.user)

        self.login_user()

        response = self.client.get(
            reverse('compare_runs'),
            {
                'run_1': run_1.id,
                'run_2': run_2.id
            }
        )

        self.assertEqual(response.status_code, 200)

    def test_compare_page_does_not_expose_other_user_run(self):
        own_run = self.create_run(user=self.user)
        other_run = self.create_run(user=self.other_user)

        self.login_user()

        response = self.client.get(
            reverse('compare_runs'),
            {
                'run_1': own_run.id,
                'run_2': other_run.id
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertNotContains(response, f'Запуск #{other_run.id}')


class RegistrationAndLoginTests(BaseTestCase):
    def test_user_can_register(self):
        response = self.client.post(
            reverse('register'),
            {
                'username': 'new_student',
                'password1': 'StrongPassword12345',
                'password2': 'StrongPassword12345'
            }
        )

        self.assertEqual(response.status_code, 302)
        self.assertTrue(User.objects.filter(username='new_student').exists())

    def test_user_can_login(self):
        response = self.client.post(
            reverse('login'),
            {
                'username': 'student',
                'password': 'StrongPassword123'
            }
        )

        self.assertEqual(response.status_code, 302)
        self.assertRedirects(response, reverse('home'))