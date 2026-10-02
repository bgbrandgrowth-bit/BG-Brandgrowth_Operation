<?php

use Illuminate\Database\Migrations\Migration;
use App\Models\ExpenseCategory;

return new class extends Migration
{
    public function up(): void
    {
        $defaults = [
            ['name' => 'Salary',             'code' => 'salary',            'reporting_group' => 'payroll',     'sort_order' => 1],
            ['name' => 'Commission',         'code' => 'commission',        'reporting_group' => 'payroll',     'sort_order' => 2],
            ['name' => 'Production Cost',    'code' => 'production_cost',   'reporting_group' => 'operations',  'sort_order' => 3],
            ['name' => 'Freelance/Outsource','code' => 'freelance_outsource','reporting_group' => 'operations', 'sort_order' => 4],
            ['name' => 'Ads & Boosting',     'code' => 'ads_boosting',      'reporting_group' => 'marketing',   'sort_order' => 5],
            ['name' => 'Office & Admin',     'code' => 'office_admin',      'reporting_group' => 'overhead',    'sort_order' => 6],
            ['name' => 'Software & Tools',   'code' => 'software_tools',    'reporting_group' => 'overhead',    'sort_order' => 7],
            ['name' => 'Transport',          'code' => 'transport',         'reporting_group' => 'overhead',    'sort_order' => 8],
            ['name' => 'Equipment',          'code' => 'equipment',         'reporting_group' => 'capex',       'sort_order' => 9],
            ['name' => 'Utilities',          'code' => 'utilities',         'reporting_group' => 'overhead',    'sort_order' => 10],
            ['name' => 'Reimbursement',      'code' => 'reimbursement',     'reporting_group' => 'payroll',     'sort_order' => 11],
            ['name' => 'Other',              'code' => 'other',             'reporting_group' => 'other',       'sort_order' => 99],
        ];

        foreach ($defaults as $cat) {
            ExpenseCategory::updateOrCreate(
                ['code' => $cat['code']],
                array_merge($cat, ['is_active' => true])
            );
        }
    }

    public function down(): void
    {
        // No destructive down — categories may have linked records
    }
};
