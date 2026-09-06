CREATE TABLE `delivery_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`phone` text NOT NULL,
	`address` text NOT NULL,
	`address_reference` text,
	`notes` text,
	`status` text DEFAULT 'recibido' NOT NULL,
	`delivered_by` text,
	`requested_at` integer NOT NULL,
	`dispatched_at` integer,
	`delivered_at` integer,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`delivered_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `delivery_orders_order_id_unique` ON `delivery_orders` (`order_id`);