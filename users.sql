-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Apr 02, 2026 at 11:07 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `bg_agency_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `employee_id` varchar(50) DEFAULT NULL,
  `email` varchar(255) NOT NULL,
  `date_of_birth` date DEFAULT NULL,
  `gender` varchar(20) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `national_id` varchar(50) DEFAULT NULL,
  `emergency_contact_name` varchar(255) DEFAULT NULL,
  `emergency_contact_phone` varchar(30) DEFAULT NULL,
  `hire_date` date DEFAULT NULL,
  `work_type` varchar(50) NOT NULL DEFAULT 'full-time',
  `work_hours_per_day` decimal(4,1) NOT NULL DEFAULT 8.0,
  `work_start_time` time DEFAULT NULL,
  `work_end_time` time DEFAULT NULL,
  `late_allowance_minutes` smallint(5) UNSIGNED NOT NULL DEFAULT 10,
  `shift_type` varchar(50) DEFAULT NULL,
  `work_schedule` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`work_schedule`)),
  `work_location` varchar(255) DEFAULT NULL,
  `contract_type` varchar(50) DEFAULT NULL,
  `contract_start_date` date DEFAULT NULL,
  `contract_end_date` date DEFAULT NULL,
  `salary` decimal(12,2) DEFAULT NULL,
  `salary_currency` varchar(10) NOT NULL DEFAULT 'KHR',
  `salary_period` varchar(20) NOT NULL DEFAULT 'monthly',
  `notes` text DEFAULT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `avatar` varchar(255) DEFAULT NULL,
  `position` varchar(255) DEFAULT NULL,
  `position_id` bigint(20) UNSIGNED DEFAULT NULL,
  `department` varchar(255) DEFAULT NULL,
  `department_id` bigint(20) UNSIGNED DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `last_login_at` timestamp NULL DEFAULT NULL,
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `name`, `employee_id`, `email`, `date_of_birth`, `gender`, `address`, `national_id`, `emergency_contact_name`, `emergency_contact_phone`, `hire_date`, `work_type`, `work_hours_per_day`, `work_start_time`, `work_end_time`, `late_allowance_minutes`, `shift_type`, `work_schedule`, `work_location`, `contract_type`, `contract_start_date`, `contract_end_date`, `salary`, `salary_currency`, `salary_period`, `notes`, `email_verified_at`, `password`, `phone`, `avatar`, `position`, `position_id`, `department`, `department_id`, `is_active`, `last_login_at`, `remember_token`, `created_at`, `updated_at`) VALUES
(1, 'Admin User', NULL, 'admin@bgdgm.com', '1991-02-25', 'male', NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, '08:00:00', '17:00:00', 0, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', NULL, NULL, NULL, 'USD', 'monthly', NULL, NULL, '$2y$12$1t5K3urC/yntgZTo3/kMTucplITWcmVoa.fRc1C5P0SHAxjtb6Fpa', '+85585889943', 'avatars/FDlXVZglJOEzfz3xHLXjAEjb8HO3iUPUBIQ7WOFB.png', NULL, NULL, NULL, NULL, 1, '2026-04-01 11:49:54', NULL, '2026-02-13 05:19:22', '2026-04-01 11:49:54'),
(2, 'Mao Chandara', NULL, 'chandara@bgdgm.com', '1991-12-25', 'male', NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, '08:00:00', '17:00:00', 120, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', NULL, NULL, 600.00, 'USD', 'monthly', NULL, NULL, '$2y$12$TDIK5KmnF38k/1jHqn68CeP0EkHF4lnVZHTUujuWEoNw14ZjZfpZS', '069424999', 'avatars/PEPBMniKsuHXIWAGK87pZvklNTDRXe4WJJTZbf56.png', NULL, NULL, NULL, NULL, 1, '2026-04-02 01:03:44', NULL, '2026-02-13 05:19:22', '2026-04-02 01:03:44'),
(3, 'Hen Konpich', NULL, 'HENKONGPICH@bgdgm.com', '2004-12-16', NULL, NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, '08:00:00', '17:00:00', 10, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', NULL, NULL, 100.00, 'USD', 'monthly', NULL, NULL, '$2y$12$0ceXtLo2ZHvgf7XT7cWlY.qGoo41LBymY.OjsmtTQ.Do4UGUIqJ7e', '096 46 66 904', NULL, 'Intern', 8, 'Production', 6, 1, '2026-04-02 01:03:48', NULL, '2026-02-13 05:19:23', '2026-04-02 01:25:58'),
(5, 'Chon Sopheaktra', NULL, 'chonSopheaktra@bgdgm.com', '2002-12-12', NULL, NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, '08:00:00', '17:00:00', 0, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', NULL, NULL, 100.00, 'USD', 'monthly', NULL, NULL, '$2y$12$Ij8.dqECfOGMvYeDolcvZemVftJT1Q68hGhh777sQP93Mjsvm.bfq', '087750562/061956122', 'avatars/DjlQTGx3GIFzoVsY6wYkkataK98S5v8ruGmMz8N4.jpg', 'Intern', 8, 'Production', 6, 0, '2026-04-01 06:28:54', NULL, '2026-02-13 05:19:23', '2026-04-02 00:39:50'),
(7, 'Hon Panha', NULL, 'panha@bgdgm.com', '1998-04-07', 'male', NULL, NULL, NULL, NULL, '2026-02-01', 'full-time', 8.0, '08:00:00', '19:00:00', 10, 'custom', '{\"monday\":{\"start\":\"09:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"09:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"09:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"09:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"09:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', '2026-02-01', NULL, 600.00, 'USD', 'monthly', NULL, NULL, '$2y$12$SqXFwWVFw084EXu0gmTW6u41XJY3zcYItWOo43r4nLr3Bx9nhHU9a', '093 514 497', 'avatars/b9XNq7ELTPvySERB3hgqMPTpoyDOiF81AxPD3i1h.jpg', 'Digital Marketing Manager', 1, 'Production', 6, 1, '2026-04-02 00:52:20', NULL, '2026-02-13 05:19:24', '2026-04-02 01:26:11'),
(8, 'Chea Votey', NULL, 'votey@bgdgm.com', '2004-11-22', 'female', NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, '08:00:00', '17:00:00', 10, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"12:00\",\"enabled\":true},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', NULL, NULL, 180.00, 'USD', 'monthly', NULL, NULL, '$2y$12$6xCWCipqdAbJ8OwnyBD0ouyIRjf8tONOu9c4ZSjRUdXOsKWeCr.pm', '+1234567897', NULL, 'Assistant Manager', 16, 'Technology & AI', 7, 1, '2026-04-02 04:59:47', NULL, '2026-02-13 05:19:24', '2026-04-02 04:59:47'),
(10, 'Ouk bonnasamanyseila', NULL, 'Oukbonnasamanyseila@bgdgm.com', '2003-10-25', 'male', NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, '08:00:00', '17:00:00', 10, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'intern_weekly', '2026-02-22', '2026-03-01', 100.00, 'USD', 'monthly', NULL, NULL, '$2y$12$ZFa3kRPIuP9./cKdNJkGaez74FYNDaIDyVC9qQR81wIMWTNxgKLIi', '089869426', NULL, 'Intern', 8, 'Production', 6, 1, '2026-04-02 01:04:49', NULL, '2026-02-13 05:19:25', '2026-04-02 01:26:15'),
(18, 'Vin Satry', NULL, 'satry@bgdgm.com', '2004-09-30', 'male', 'សង្កាត់ស្ទឹងមានជ័យ  ខណ្ឌស្ទឹងមានជ័យ  ខេត្ត/ក្រុង​ ភ្នំពេញ', NULL, 'Hunly Change', '92 420 903', '2026-03-16', 'full-time', 8.0, '08:00:00', '17:00:00', 10, 'morning', '{\"monday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"tuesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"wednesday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"thursday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"friday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":true},\"saturday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'staff_fulltime', '2026-03-16', NULL, 200.00, 'USD', 'monthly', NULL, NULL, '$2y$12$DGZZjwHX0NawqX3YRw6r5upb0Jorkkf.5v.NCEF39DQLv14Ybxmum', '884759780', NULL, 'Intern', 8, 'Production', 6, 1, '2026-04-02 01:09:15', NULL, '2026-03-17 03:20:12', '2026-04-02 01:26:19'),
(21, 'LBC', NULL, 'lbc@bgdgm.com', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, NULL, NULL, 10, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'KHR', 'monthly', NULL, NULL, '$2y$12$jcLFLjwRyL7C/HrPwGk9neaZAJfu2U1iUGqsy1bctd2VtS.9uAgoW', NULL, NULL, NULL, NULL, NULL, NULL, 1, NULL, NULL, '2026-03-17 11:57:56', '2026-04-01 04:04:22'),
(22, 'Police', NULL, 'Police123.321@gmail.com', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, NULL, NULL, 10, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'KHR', 'monthly', NULL, NULL, '$2y$12$13Gu/VQFmYAs6uAyvp1WKeEueeoihY2hrze7oQRgc45r0hHtfPSQ2', NULL, NULL, NULL, NULL, NULL, NULL, 1, NULL, NULL, '2026-03-28 07:15:15', '2026-03-28 07:15:54'),
(23, 'Saravann', NULL, 'Saravann123@bgdgm.com', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'full-time', 8.0, NULL, NULL, 10, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'KHR', 'monthly', NULL, NULL, '$2y$12$nAMPZMNdPrUAxvVqDwlAI.z10FW524JWNwSKgcwxo4pT8.e.d6Yqe', NULL, NULL, NULL, NULL, NULL, NULL, 1, NULL, NULL, '2026-03-28 08:09:05', '2026-03-28 08:09:28'),
(24, 'Leng Vimeanchornai', NULL, 'chornai@bgdgm.com', '2006-04-24', NULL, NULL, NULL, NULL, NULL, '2026-03-03', 'full-time', 8.0, '08:00:00', '17:00:00', 10, 'morning', '{\"monday\":{\"start\":\"00:00\",\"end\":\"19:00\",\"enabled\":true},\"tuesday\":{\"start\":\"00:00\",\"end\":\"19:00\",\"enabled\":true},\"wednesday\":{\"start\":\"00:00\",\"end\":\"19:00\",\"enabled\":true},\"thursday\":{\"start\":\"00:00\",\"end\":\"19:00\",\"enabled\":true},\"friday\":{\"start\":\"00:00\",\"end\":\"19:00\",\"enabled\":true},\"saturday\":{\"start\":\"00:00\",\"end\":\"19:00\",\"enabled\":true},\"sunday\":{\"start\":\"08:00\",\"end\":\"17:00\",\"enabled\":false}}', NULL, 'intern_probation', '2026-03-03', '2026-06-03', 100.00, 'USD', 'monthly', NULL, NULL, '$2y$12$50fs4pXxqZ87odmI9oM2rOwXIa36mxZ9tdQoYFQC91TPxK/US4VK2', NULL, NULL, 'Intern', 8, 'Production', 6, 1, '2026-04-02 05:01:26', NULL, '2026-04-01 13:29:14', '2026-04-02 05:01:26');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_email_unique` (`email`),
  ADD UNIQUE KEY `users_employee_id_unique` (`employee_id`),
  ADD KEY `users_department_index` (`department`),
  ADD KEY `users_is_active_index` (`is_active`),
  ADD KEY `users_position_index` (`position`),
  ADD KEY `users_last_login_at_index` (`last_login_at`),
  ADD KEY `users_created_at_index` (`created_at`),
  ADD KEY `users_department_id_foreign` (`department_id`),
  ADD KEY `users_position_id_foreign` (`position_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=25;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `users_department_id_foreign` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `users_position_id_foreign` FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

