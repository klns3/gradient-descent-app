from django.db import models
from django.contrib.auth.models import User


class Run(models.Model):
    STATUS_CHOICES = [
        ('new', 'Новый'),
        ('completed', 'Завершён'),
        ('stopped', 'Остановлен'),
        ('error', 'Ошибка'),
    ]

    STOP_REASON_CHOICES = [
        ('epsilon_reached', 'Достигнута точность'),
        ('max_iterations', 'Достигнут лимит итераций'),
        ('manual_stop', 'Остановлен пользователем'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='runs',
        verbose_name='Пользователь'
    )

    # Коэффициенты функции
    a = models.FloatField(verbose_name='Коэффициент a')
    b = models.FloatField(verbose_name='Коэффициент b')
    c = models.FloatField(default=0, verbose_name='Коэффициент c')
    d = models.FloatField(default=0, verbose_name='Коэффициент d')
    e = models.FloatField(default=0, verbose_name='Коэффициент e')
    k = models.FloatField(default=0, verbose_name='Коэффициент k')

    # Начальная точка
    x0 = models.FloatField(verbose_name='Начальная координата x0')
    y0 = models.FloatField(verbose_name='Начальная координата y0')

    # Параметры алгоритма
    learning_rate = models.FloatField(verbose_name='Шаг обучения')
    max_iterations = models.PositiveIntegerField(verbose_name='Максимальное число итераций')
    epsilon = models.FloatField(default=0.001, verbose_name='Точность')

    # Итоговые результаты
    final_x = models.FloatField(null=True, blank=True, verbose_name='Итоговая координата x')
    final_y = models.FloatField(null=True, blank=True, verbose_name='Итоговая координата y')
    final_value = models.FloatField(null=True, blank=True, verbose_name='Итоговое значение функции')

    final_grad_x = models.FloatField(null=True, blank=True, verbose_name='Итоговый градиент по x')
    final_grad_y = models.FloatField(null=True, blank=True, verbose_name='Итоговый градиент по y')
    final_grad_norm = models.FloatField(null=True, blank=True, verbose_name='Итоговая норма градиента')
    final_log_grad_norm = models.FloatField(null=True, blank=True, verbose_name='Логарифм нормы градиента')

    error_to_minimum = models.FloatField(null=True, blank=True, verbose_name='Ошибка до минимума')
    error_by_value = models.FloatField(null=True, blank=True, verbose_name='Ошибка по значению функции')

    extremum_type = models.CharField(max_length=100, null=True, blank=True, verbose_name='Тип экстремума')

    hessian_11 = models.FloatField(null=True, blank=True, verbose_name='Hessian h11')
    hessian_12 = models.FloatField(null=True, blank=True, verbose_name='Hessian h12')
    hessian_21 = models.FloatField(null=True, blank=True, verbose_name='Hessian h21')
    hessian_22 = models.FloatField(null=True, blank=True, verbose_name='Hessian h22')

    lambda_1 = models.FloatField(null=True, blank=True, verbose_name='Собственное значение λ1')
    lambda_2 = models.FloatField(null=True, blank=True, verbose_name='Собственное значение λ2')

    learning_rate_analysis = models.TextField(null=True, blank=True, verbose_name='Анализ шага обучения')

    steps_count = models.PositiveIntegerField(default=0, verbose_name='Количество шагов')
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='new',
        verbose_name='Статус'
    )
    stop_reason = models.CharField(
        max_length=50,
        choices=STOP_REASON_CHOICES,
        blank=True,
        null=True,
        verbose_name='Причина остановки'
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания')

    class Meta:
        verbose_name = 'Запуск алгоритма'
        verbose_name_plural = 'Запуски алгоритма'
        ordering = ['-created_at']

    def __str__(self):
        return f'Запуск #{self.id} — {self.user.username} — {self.created_at:%d.%m.%Y %H:%M}'


class Step(models.Model):
    run = models.ForeignKey(
        Run,
        on_delete=models.CASCADE,
        related_name='steps',
        verbose_name='Запуск'
    )
    step_number = models.PositiveIntegerField(verbose_name='Номер шага')

    x = models.FloatField(verbose_name='Координата x')
    y = models.FloatField(verbose_name='Координата y')

    grad_x = models.FloatField(verbose_name='Градиент по x')
    grad_y = models.FloatField(verbose_name='Градиент по y')

    function_value = models.FloatField(verbose_name='Значение функции')

    class Meta:
        verbose_name = 'Шаг алгоритма'
        verbose_name_plural = 'Шаги алгоритма'
        ordering = ['step_number']
        unique_together = ('run', 'step_number')

    def __str__(self):
        return f'Шаг {self.step_number} для запуска #{self.run.id}'


class Example(models.Model):
    CATEGORY_CHOICES = [
        ('basic', 'Базовый пример'),
        ('fast', 'Быстрая сходимость'),
        ('slow', 'Медленная сходимость'),
        ('divergence', 'Расходимость'),
    ]

    title = models.CharField(max_length=200, verbose_name='Название')
    description = models.TextField(verbose_name='Описание')

    # Коэффициенты функции
    a = models.FloatField(verbose_name='Коэффициент a')
    b = models.FloatField(verbose_name='Коэффициент b')
    c = models.FloatField(default=0, verbose_name='Коэффициент c')
    d = models.FloatField(default=0, verbose_name='Коэффициент d')
    e = models.FloatField(default=0, verbose_name='Коэффициент e')
    k = models.FloatField(default=0, verbose_name='Коэффициент k')

    # Начальная точка
    x0 = models.FloatField(verbose_name='Начальная координата x0')
    y0 = models.FloatField(verbose_name='Начальная координата y0')

    # Параметры алгоритма
    learning_rate = models.FloatField(verbose_name='Шаг обучения')
    max_iterations = models.PositiveIntegerField(verbose_name='Максимальное число итераций')
    epsilon = models.FloatField(default=0.001, verbose_name='Точность')

    category = models.CharField(
        max_length=30,
        choices=CATEGORY_CHOICES,
        default='basic',
        verbose_name='Категория'
    )

    class Meta:
        verbose_name = 'Учебный пример'
        verbose_name_plural = 'Учебные примеры'
        ordering = ['title']

    def __str__(self):
        return self.title