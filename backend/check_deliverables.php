<?php

require __DIR__.'/vendor/autoload.php';
$app = require_once __DIR__.'/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\ProdDeliverable;
use App\Models\ProdRequestInbox;
use App\Models\StudioContentItem;
use App\Models\VideoProduction;
use Illuminate\Support\Facades\DB;

echo "=== DELIVERABLES INSPECTION ===\n";
$deliverables = ProdDeliverable::whereNull('deleted_at')->get();
foreach ($deliverables as $d) {
    echo "ID: {$d->id} | Name: {$d->name} | Notes: " . json_encode($d->notes) . " | CarryOver: " . json_encode($d->carry_over_note) . "\n";
}

echo "\n=== PROD REQUEST INBOX ===\n";
$inbox = ProdRequestInbox::whereNull('deleted_at')->get();
foreach ($inbox as $i) {
    echo "ID: {$i->id} | Title: {$i->title} | ConvertedDelivID: {$i->converted_deliverable_id} | Description: " . json_encode($i->description) . " | Notes: " . json_encode($i->notes) . "\n";
}

echo "\n=== STUDIO CONTENT ITEMS ===\n";
if (\Illuminate\Support\Facades\Schema::hasTable('studio_content_items')) {
    $studio = DB::table('studio_content_items')->get();
    foreach ($studio as $s) {
        echo "ID: {$s->id} | Title: " . ($s->title ?? '') . " | Caption: " . json_encode($s->caption ?? null) . " | DelivID: " . ($s->prod_deliverable_id ?? 'N/A') . "\n";
    }
}

echo "\n=== PROD TASK ATTACHMENTS (Type: note/script) ===\n";
if (\Illuminate\Support\Facades\Schema::hasTable('prod_task_attachments')) {
    $atts = DB::table('prod_task_attachments')->get();
    foreach ($atts as $a) {
        echo "ID: {$a->id} | Name: {$a->name} | Ref: {$a->reference_type}:{$a->reference_id} | Content/URL: " . json_encode($a->content ?? $a->file_url) . "\n";
    }
}
