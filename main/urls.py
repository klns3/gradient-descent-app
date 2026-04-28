from django.contrib.auth.views import LogoutView
from django.urls import path

from . import views

urlpatterns = [
    path('', views.home, name='home'),

    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', LogoutView.as_view(), name='logout'),

    path('save-run/', views.save_run, name='save_run'),

    path('history/', views.history_list, name='history_list'),
    path('history/<int:run_id>/', views.history_detail, name='history_detail'),
    path('delete-run/<int:run_id>/', views.delete_run, name='delete_run'),

    path('compare/', views.compare_runs, name='compare_runs'),

    path('examples/', views.examples_list, name='examples_list'),

    path('theory/', views.theory, name='theory'),
]