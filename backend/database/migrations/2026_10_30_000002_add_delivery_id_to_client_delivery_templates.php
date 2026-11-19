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

            $hasIdPlaceholder = str_contains($tpl, '{delivery_id}')
                || str_contains($tpl, '{deliverable_id}')
                || str_contains($tpl, '{id}')
                || str_contains($tpl, '[delivery_id]')
                || str_contains($tpl, '[deliverable_id]')
                || str_contains($tpl, '[id]');

            if (!$hasIdPlaceholder) {
                if (str_contains($tpl, '📌 <b>{delivery_name}</b>')) {
                    $newTpl = str_replace('📌 <b>{delivery_name}</b>', '📌 <b>#{delivery_id} - {delivery_name}</b>', $tpl);
                } elseif (str_contains($tpl, '📌 <b>{request_title}</b>')) {
                    $newTpl = str_replace('📌 <b>{request_title}</b>', '📌 <b>#{delivery_id} - {request_title}</b>', $tpl);
                } elseif (str_contains($tpl, '{delivery_name}</b>')) {
                    $newTpl = str_replace('{delivery_name}</b>', '#{delivery_id} - {delivery_name}</b>', $tpl);
                } elseif (str_contains($tpl, '{delivery_name}')) {
                    $newTpl = str_replace('{delivery_name}', '#{delivery_id} - {delivery_name}', $tpl);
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
            if ($tpl && str_contains($tpl, '#{delivery_id} - ')) {
                $client->update([
                    'delivery_message_template' => str_replace('#{delivery_id} - ', '', $tpl),
                ]);
            }
        }
    }
};
