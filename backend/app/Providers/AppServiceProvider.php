<?php

namespace App\Providers;

use App\Models\CrmInvoice;
use App\Models\ProdDeliverable;
use App\Models\ProdTask;
use App\Observers\CrmInvoiceObserver;
use App\Observers\ProdDeliverableObserver;
use App\Observers\ProdTaskObserver;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        CrmInvoice::observe(CrmInvoiceObserver::class);
        ProdDeliverable::observe(ProdDeliverableObserver::class);
        ProdTask::observe(ProdTaskObserver::class);
    }
}
