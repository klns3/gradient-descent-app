from django.contrib import admin
from .models import Run, Step, Example


class StepInline(admin.TabularInline):
    model = Step
    extra = 0
    fields = ('step_number', 'x', 'y', 'grad_x', 'grad_y', 'function_value')


@admin.register(Run)
class RunAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'status', 'steps_count', 'final_value', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('user__username', 'user__email')
    inlines = [StepInline]


@admin.register(Step)
class StepAdmin(admin.ModelAdmin):
    list_display = ('id', 'run', 'step_number', 'x', 'y', 'function_value')
    list_filter = ('run',)
    search_fields = ('run__user__username',)


@admin.register(Example)
class ExampleAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'learning_rate', 'max_iterations', 'epsilon')
    list_filter = ('category',)
    search_fields = ('title', 'description')


admin.site.site_header = 'Администрирование приложения'
admin.site.site_title = 'Luft Admin'
admin.site.index_title = 'Панель управления проектом'