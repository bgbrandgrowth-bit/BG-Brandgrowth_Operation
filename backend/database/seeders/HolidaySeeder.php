<?php

namespace Database\Seeders;

use App\Models\Holiday;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class HolidaySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $holidays = [
            // 2026 Cambodia Public Holidays
            [
                'name' => 'International New Year Day',
                'date' => '2026-01-01',
                'type' => 'Public Holiday',
                'description' => 'International New Year celebration',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Victory Day',
                'date' => '2026-01-07',
                'type' => 'Public Holiday',
                'description' => 'Victory over Khmer Rouge Regime',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'International Women\'s Day',
                'date' => '2026-03-08',
                'type' => 'Public Holiday',
                'description' => 'International Women\'s Rights Day',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Khmer New Year',
                'date' => '2026-04-14',
                'type' => 'Public Holiday',
                'description' => 'Cambodian New Year celebration - Day 1',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Khmer New Year',
                'date' => '2026-04-15',
                'type' => 'Public Holiday',
                'description' => 'Cambodian New Year celebration - Day 2',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Khmer New Year',
                'date' => '2026-04-16',
                'type' => 'Public Holiday',
                'description' => 'Cambodian New Year celebration - Day 3',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'International Labor Day',
                'date' => '2026-05-01',
                'type' => 'Public Holiday',
                'description' => 'International Workers\' Day',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Royal Plowing Ceremony',
                'date' => '2026-05-11',
                'type' => 'Public Holiday',
                'description' => 'Traditional farming ceremony',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'King Sihamoni\'s Birthday',
                'date' => '2026-05-14',
                'type' => 'Public Holiday',
                'description' => 'Birthday of King Norodom Sihamoni',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Visaka Bochea Day',
                'date' => '2026-05-31',
                'type' => 'Public Holiday',
                'description' => 'Buddha\'s Birthday, Enlightenment and Death',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Queen Mother\'s Birthday',
                'date' => '2026-06-18',
                'type' => 'Public Holiday',
                'description' => 'Birthday of Queen Mother Norodom Monineath',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Constitution Day',
                'date' => '2026-09-24',
                'type' => 'Public Holiday',
                'description' => 'Cambodian Constitution Day',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Pchum Ben Day',
                'date' => '2026-10-08',
                'type' => 'Public Holiday',
                'description' => 'Ancestors\' Day - Day 1',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Pchum Ben Day',
                'date' => '2026-10-09',
                'type' => 'Public Holiday',
                'description' => 'Ancestors\' Day - Day 2',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Pchum Ben Day',
                'date' => '2026-10-10',
                'type' => 'Public Holiday',
                'description' => 'Ancestors\' Day - Day 3',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Mourning Day King Father',
                'date' => '2026-10-15',
                'type' => 'Public Holiday',
                'description' => 'Commemoration of King Father Norodom Sihanouk',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Coronation Day',
                'date' => '2026-10-29',
                'type' => 'Public Holiday',
                'description' => 'King Sihamoni Coronation Anniversary',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Independence Day',
                'date' => '2026-11-09',
                'type' => 'Public Holiday',
                'description' => 'Independence from France',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Water Festival',
                'date' => '2026-11-26',
                'type' => 'Public Holiday',
                'description' => 'Bon Om Touk - Water Festival Day 1',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Water Festival',
                'date' => '2026-11-27',
                'type' => 'Public Holiday',
                'description' => 'Bon Om Touk - Water Festival Day 2',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Water Festival',
                'date' => '2026-11-28',
                'type' => 'Public Holiday',
                'description' => 'Bon Om Touk - Water Festival Day 3',
                'is_recurring' => true,
                'is_active' => true,
            ],
            
            // Company Holidays
            [
                'name' => 'Company Foundation Day',
                'date' => '2026-03-15',
                'type' => 'Company Holiday',
                'description' => 'Anniversary of company establishment',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Mid-Year Team Building',
                'date' => '2026-06-26',
                'type' => 'Company Holiday',
                'description' => 'Company-wide team building event',
                'is_recurring' => false,
                'is_active' => true,
            ],
            [
                'name' => 'Year-End Closure',
                'date' => '2026-12-28',
                'type' => 'Company Holiday',
                'description' => 'Year-end office closure',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Year-End Closure',
                'date' => '2026-12-29',
                'type' => 'Company Holiday',
                'description' => 'Year-end office closure',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Year-End Closure',
                'date' => '2026-12-30',
                'type' => 'Company Holiday',
                'description' => 'Year-end office closure',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Year-End Closure',
                'date' => '2026-12-31',
                'type' => 'Company Holiday',
                'description' => 'Year-end office closure',
                'is_recurring' => true,
                'is_active' => true,
            ],
            
            // Optional Holidays
            [
                'name' => 'Chinese New Year',
                'date' => '2026-02-17',
                'type' => 'Optional Holiday',
                'description' => 'Lunar New Year celebration (optional)',
                'is_recurring' => true,
                'is_active' => true,
            ],
            [
                'name' => 'Christmas Day',
                'date' => '2026-12-25',
                'type' => 'Optional Holiday',
                'description' => 'Christian Christmas celebration (optional)',
                'is_recurring' => true,
                'is_active' => true,
            ],
        ];

        foreach ($holidays as $holiday) {
            Holiday::updateOrCreate(
                ['date' => $holiday['date'], 'name' => $holiday['name']],
                $holiday
            );
        }
    }
}
