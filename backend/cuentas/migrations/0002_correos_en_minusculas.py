from django.db import migrations
from django.db.models.functions import Lower, Trim


def correos_en_minusculas(apps, schema_editor):
    """Si dos cuentas solo difieren en mayúsculas, falla por unicidad y se resuelve a mano."""
    Usuario = apps.get_model('cuentas', 'Usuario')
    Usuario.objects.using(schema_editor.connection.alias).update(email=Lower(Trim('email')))


class Migration(migrations.Migration):

    dependencies = [
        ('cuentas', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(correos_en_minusculas, migrations.RunPython.noop),
    ]
