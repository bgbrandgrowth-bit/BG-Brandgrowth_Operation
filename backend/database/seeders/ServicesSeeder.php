<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class ServicesSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AgencyPackagesSeeder::class,
        ]);
    }
}
