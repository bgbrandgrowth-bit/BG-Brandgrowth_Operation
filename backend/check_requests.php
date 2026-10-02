$total = App\Models\ProdRequestInbox::count();
$withInvoice = App\Models\ProdRequestInbox::whereNotNull("crm_invoice_id")->count();
$withoutInvoice = App\Models\ProdRequestInbox::whereNull("crm_invoice_id")->count();
echo "Total Requests: $total\n";
echo "With Invoice (income tracked): $withInvoice\n";
echo "Without Invoice (package-based): $withoutInvoice\n";
