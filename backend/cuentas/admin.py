from django.contrib import admin
from .models import (Grupo, Usuario, Participante)
# Register your models here.
admin.site.register(Grupo)
admin.site.register(Usuario)
admin.site.register(Participante)