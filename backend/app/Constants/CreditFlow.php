<?php

namespace App\Constants;

class CreditFlow
{
    public const DEDUCT_AUTO_MONTHLY = 'auto_monthly';
    public const DEDUCT_AUTO_ON_DELIVERY_CREATE = 'auto_on_delivery_create';
    public const DEDUCT_ON_REQUEST = 'on_request';

    public const DEDUCT_TYPES = [
        self::DEDUCT_AUTO_MONTHLY,
        self::DEDUCT_AUTO_ON_DELIVERY_CREATE,
        self::DEDUCT_ON_REQUEST,
    ];

    /**
     * Deduct at deliverable creation time.
     */
    public const IMMEDIATE_DEDUCT_TYPES = [
        self::DEDUCT_AUTO_ON_DELIVERY_CREATE,
        self::DEDUCT_ON_REQUEST,
    ];
}
