from django.db import migrations, models

from cuentas.models import normalizar_nombre


def calcular_claves(apps, schema_editor):
    """Si una persona ya está en dos grupos, la restricción falla y todo se revierte."""
    Participante = apps.get_model('cuentas', 'Participante')
    participantes = Participante.objects.using(schema_editor.connection.alias)
    for participante in participantes.all():
        participante.clave = normalizar_nombre(participante.nombres, participante.apellidos)
        participante.save(update_fields=['clave'])


class Migration(migrations.Migration):

    dependencies = [
        ('cuentas', '0002_correos_en_minusculas'),
    ]

    operations = [
        migrations.AddField(
            model_name='participante',
            name='clave',
            field=models.TextField(default='', editable=False),
            preserve_default=False,
        ),
        migrations.RunPython(calcular_claves, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name='participante',
            constraint=models.UniqueConstraint(
                deferrable=models.Deferrable['DEFERRED'],
                fields=('clave',),
                name='participante_unico',
            ),
        ),
    ]
