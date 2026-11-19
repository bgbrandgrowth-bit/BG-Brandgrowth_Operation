<?php

use App\Models\CrmClient;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $clients = CrmClient::whereNotNull('delivery_message_template')->get();
        foreach ($clients as $client) {
            $tpl = $client->delivery_message_template;
            if (!$tpl) {
                continue;
            }

            $hasTaskPlaceholder = str_contains($tpl, '{task_name}')
                || str_contains($tpl, '{task_title}')
                || str_contains($tpl, '[task_name]')
                || str_contains($tpl, '[task_title]');

            if (!$hasTaskPlaceholder) {
                if (str_contains($tpl, '{delivery_name}</b>')) {
                    $newTpl = str_replace('{delivery_name}</b>', "{delivery_name}</b>\n📝 Task: <b>{task_name}</b>", $tpl);
                } elseif (str_contains($tpl, '{delivery_name}')) {
                    $newTpl = str_replace('{delivery_name}', "{delivery_name}\n📝 Task: <b>{task_name}</b>", $tpl);
                } elseif (str_contains($tpl, '{request_title}</b>')) {
                    $newTpl = str_replace('{request_title}</b>', "{request_title}</b>\n📝 Task: <b>{task_name}</b>", $tpl);
                } elseif (str_contains($tpl, '{request_title}')) {
                    $newTpl = str_replace('{request_title}', "{request_title}\n📝 Task: <b>{task_name}</b>", $tpl);
                } else {
                    $newTpl = $tpl;
                }

                if ($newTpl !== $tpl) {
                    $client->update(['delivery_message_template' => $newTpl]);
                }
            }
        }
    }

    public function down(): void
    {
        $clients = CrmClient::whereNotNull('delivery_message_template')->get();
        foreach ($clients as $client) {
            $tpl = $client->delivery_message_template;
            if ($tpl && str_contains($tpl, "\n📝 Task: <b>{task_name}</b>")) {
                $client->update([
                    'delivery_message_template' => str_replace("\n📝 Task: <b>{task_name}</b>", '', $tpl),
                ]);
            }
        }
    }
};
