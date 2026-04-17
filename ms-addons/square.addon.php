<?php
/*
Documentation: https://docs.connect.squareup.com/payments/online-payments
*/
if ( ! class_exists( 'MUSIC_STORE_SQUARE_ADDON' ) ) {
	class MUSIC_STORE_SQUARE_ADDON {

		private static $instance;
		private $licenses;
		private $default_settings;
		private $current_settings;

		public static function init() {
			if ( null == self::$instance ) {
				self::$instance = new self();
			}

			return self::$instance;
		} // End init

		public function __construct() {
			$this->licenses         = array();
			$this->default_settings = array(
				'enabled'            => 0,
				'square_key'         => '',
				'square_accesstoken' => '',
				'mode'               => 1,
				'label'              => 'Square',
			);

			if ( ! is_admin() ) {
				add_action( 'musicstore_calling_payment_gateway', array( $this, 'send_to_square' ), 10, 2 );
				add_action( 'musicstore_checking_payment', array( $this, 'check_payment' ), 1 );
				add_filter( 'musicstore_payment_gateway_enabled', array( $this, 'is_enabled' ), 10 );
				add_filter( 'musicstore_payment_gateway_list', array( $this, 'populate_list' ), 10 );
			} else {
				add_action( 'musicstore_settings_page', array( &$this, 'show_settings' ), 11 );
				add_action( 'musicstore_save_settings', array( &$this, 'save_settings' ), 11 );
			}
		} // End __construct

		/**************************** PRIVATE METHODS ***************************/

		private function _settings( $reload = false ) {
			if ( empty( $this->current_settings ) || $reload ) {
				$this->current_settings = get_option( 'ms_square_settings', $this->default_settings );
			}

			return $this->current_settings;
		} // End _settings

		private function _set_license( $license_type ) {
			if ( function_exists( 'music_store_set_license' ) ) {
				music_store_set_license( $license_type, $this->licenses );
			}
		} // End _set_license

		private function _exit() {
			remove_all_actions( 'shutdown' );
			exit;
		} // End _exit

		private function _log( $message, $print = false ) {
			error_log( $message );
			if ( $print ) {
				print $message;
			}
		} // End _log

		/************************************** PUBLIC METHODS  **************************************/

		public function is_enabled( $enabled ) {
			$settings = $this->_settings();
			return $settings['enabled'] || $enabled;
		} // End is_enabled

		public function populate_list( $payment_gateways ) {
			if ( $this->is_enabled( false ) ) {
				$settings                   = $this->_settings();
				$label                      = ( ! empty( $settings['label'] ) ) ? __( $settings['label'], 'music-store' ) : $this->default_settings['label']; // phpcs:ignore WordPress.WP.I18n.NonSingularStringLiteralText
				$payment_gateways['square'] = $label;
			}
			return $payment_gateways;
		} // End populate_list

		public function show_settings() {
			$settings = $this->_settings( true );
			?>
			<div id="metabox_basic_settings" class="postbox" >
				<h3 class='hndle' style="padding:5px;"><span>Square <?php esc_html_e( 'Payment Gateway', 'music-store' ); ?></span></h3>
				<div class="inside">
					<table class="form-table">
						<tr>
							<th scope="row"><?php esc_html_e( 'Enable Square?', 'music-store' ); ?></th>
							<td>
								<input type="checkbox" name="square_enabled" <?php print ( ! empty( $settings['enabled'] ) ? 'checked' : '' ); ?> />
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'Label', 'music-store' ); ?></th>
							<td><input type="text" name="square_label" style="width:100%;" value="<?php print esc_attr( ! empty( $settings['label'] ) ? $settings['label'] : '' ); ?>" /></td>
						</tr>
						<tr>
							<th scope="row">Squareup.com <?php esc_html_e( 'Location ID', 'music-store' ); ?></th>
							<td>
								<input type="text" name="square_key" style="width:100%;" value="<?php echo esc_attr( $settings['square_key'] ); ?>" />
							</td>
						</tr>
						<tr>
							<th scope="row">Squareup.com <?php esc_html_e( 'Access Token', 'music-store' ); ?></th>
							<td>
								<input type="text" name="square_accesstoken" style="width:100%;" value="<?php echo esc_attr( $settings['square_accesstoken'] ); ?>" />
							</td>
						</tr>
						<tr valign="top">
							<th scope="row"><?php esc_html_e( 'Square Mode', 'music-store' ); ?></th>
							<td>
								<select name="square_mode">
									<option value="1" <?php if ( '0' != $settings['mode'] ) {
										echo 'selected';} ?>>
										<?php esc_html_e( 'Production - real payments processed', 'music-store' ); ?>
									</option>
									<option value="0" <?php if ( '0' == $settings['mode'] ) {
										echo 'selected';} ?>>
										<?php esc_html_e( 'SandBox - Square testing sandbox area', 'music-store' ); ?>
									</option>
								</select>
							</td>
						</tr>
					</table>
				</div>
			</div>
			<?php
		} // End show_settings

		public function save_settings() {
			$settings               = array(
				'enabled'            => isset( $_REQUEST['square_enabled'] ) ? 1 : 0,
				'square_key'         => isset( $_REQUEST['square_key'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['square_key'] ) ) : '',
				'square_accesstoken' => isset( $_REQUEST['square_accesstoken'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['square_accesstoken'] ) ) : '',
				'mode'               => isset( $_REQUEST['square_mode'] ) && is_numeric( $_REQUEST['square_mode'] ) ? intval( $_REQUEST['square_mode'] ) : 0,
				'label'              => isset( $_REQUEST['square_label'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['square_label'] ) ) : '',
			);
			$this->current_settings = $settings;
			update_option( 'ms_square_settings', $settings );
		} // End save_settings

		/************************ PRIVATE API HELPER  *****************************/

		private function _square_api_call( $endpoint, $body, $access_token, $is_sandbox = false, $method = 'POST' ) {
			$base_url = $is_sandbox
				? 'https://connect.squareupsandbox.com'
				: 'https://connect.squareup.com';

			$response = wp_remote_request(
				$base_url . $endpoint,
				array(
					'method'  => $method,
					'headers' => array(
						'Authorization'  => 'Bearer ' . $access_token,
						'Content-Type'   => 'application/json',
					),
					'body'    => ( 'GET' !== $method && ! empty( $body ) ) ? json_encode( $body ) : null,
					'timeout' => 30,
				)
			);

			if ( is_wp_error( $response ) ) {
				return array(
					'success' => false,
					'error'   => $response->get_error_message(),
				);
			}

			$response_body = wp_remote_retrieve_body( $response );
			$response_data = json_decode( $response_body, true );
			$status_code   = wp_remote_retrieve_response_code( $response );

			if ( $status_code >= 400 ) {
				return array(
					'success' => false,
					'error'   => 'HTTP ' . $status_code,
					'details' => isset( $response_data['errors'] ) ? $response_data['errors'] : array(),
				);
			}

			return array(
				'success' => true,
				'data'    => $response_data,
			);
		} // End _square_api_call

		/************************ PUBLIC METHODS  *****************************/

		public function send_to_square( $amount, $purchase_settings ) {
			global $music_store_settings;

			if (
				! $this->is_enabled( false ) ||
				! isset( $_REQUEST['ms_payment_gateway'] ) ||
				'square' != $_REQUEST['ms_payment_gateway']
			) {
				return;
			}

			if ( $amount > 0 ) {
				$item_name = ( ! empty( $purchase_settings['item_name'] ) ) ? $purchase_settings['item_name'] : '';
				$item_name = html_entity_decode( $item_name, ENT_COMPAT, 'UTF-8' );
				if ( function_exists( 'music_store_apply_taxes' ) ) {
					$amount = music_store_apply_taxes( $amount );
				}
				$amount   = round( $amount * 100, 0 );
				$settings = $this->_settings();
				$currency = strtoupper( ( ! empty( $music_store_settings['ms_paypal_currency'] ) ) ? $music_store_settings['ms_paypal_currency'] : 'usd' );

				$purchase_id = ( ! empty( $purchase_settings['id'] ) ) ? $purchase_settings['id'] : '';
				$products_id = '';
				$baseurl     = $purchase_settings['baseurl'];
				$cancelurl   = $purchase_settings['cancelurl'];

				if ( ! empty( $purchase_settings['products'] ) ) {
					foreach ( $purchase_settings['products'] as $product ) {
						$products_id .= ( isset( $product->product_id ) ) ? $product->product_id : $product->ID;
					}
				}
				$coupon_code = ( ! empty( $purchase_settings['coupon'] ) ) ? '|ms_coupon_code=' . $purchase_settings['coupon'] : '';
				$buyer       = ( 0 != ( $user_id = get_current_user_id() ) ) ? '|buyer_id=' . $user_id : ''; // phpcs:ignore Squiz.PHP.DisallowMultipleAssignments

				error_reporting( E_ERROR | E_PARSE );

				$redirect_url = apply_filters( 'musicstore_notify_url', $baseurl . '|pid=' . $products_id . '|purchase_id=' . $purchase_id . '|rtn_act=purchased_product_music_store' . $coupon_code . $buyer . '&ms_square_ipncheck=1' );

				$body = array(
					'idempotency_key' => uniqid( '', true ),
					'order' => array(
						'location_id' => $settings['square_key'],
						'line_items' => array(
							array(
								'name' => sanitize_text_field( $item_name ),
								'quantity' => '1',
								'base_price_money' => array(
									'amount' => $amount,
									'currency' => $currency
								)
							)
						)
					),
					'checkout_options' => array(
						'redirect_url' => $redirect_url
					)
				);

				$api_result = $this->_square_api_call(
					'/v2/online-checkout/payment-links',
					$body,
					$settings['square_accesstoken'],
					! $settings['mode']
				);

				if ( ! $api_result['success'] ) {
					$error_message = 'Square API Error:<br/><ul>';
					if ( ! empty( $api_result['error'] ) ) {
						$error_message .= '<li>❌ ' . esc_html( $api_result['error'] ) . '</li>';
					}
					if ( ! empty( $api_result['details'] ) ) {
						foreach ( $api_result['details'] as $detail ) {
							$error_message .= '<li>❌ ' . ( isset( $detail['detail'] ) ? esc_html( $detail['detail'] ) : esc_html( json_encode( $detail ) ) ) . '</li>';
						}
					}
					$error_message .= '</ul>';
					$this->_log( $error_message, true );
					$this->_exit();
				}

				$payment_link = $api_result['data']['payment_link'] ?? array();
				$checkout_url = isset( $payment_link['url'] ) ? $payment_link['url'] : '';

				if ( empty( $checkout_url ) ) {
					$this->_log( 'Square: No checkout URL returned', true );
					$this->_exit();
				}

				// Save the order_id returned by Square so check_payment can
				// retrieve it without relying on Square's redirect params.
				$linked_order_id = isset( $payment_link['order_id'] ) ? $payment_link['order_id'] : '';
				if ( ! empty( $linked_order_id ) && ! empty( $purchase_id ) ) {
					set_transient( 'ms_square_order_' . $purchase_id, $linked_order_id, DAY_IN_SECONDS );
				}

				// This redirects to the Square hosted checkout page
				if ( ! headers_sent() ) {
					header( 'Location: ' . $checkout_url );
				} else {
					print '<script>document.location.href="' . esc_js( $checkout_url ) . '";</script>';
				}

				$this->_exit();
			}
		} // End send_to_square

		public function check_payment() {
			global $music_store_settings, $wpdb;

			if (
				$this->is_enabled( false ) &&
				isset( $_REQUEST['ms_square_ipncheck'] )
			) {
				// Parse purchase_id early so we can look up the saved order_id
				// even when Square doesn't append params to the redirect URL (e.g. sandbox).
				$_early_params = isset( $_GET['ms-action'] ) ? explode( '|', sanitize_text_field( wp_unslash( $_GET['ms-action'] ) ) ) : array();
				$_early_ipn    = array();
				foreach ( $_early_params as $_ep ) {
					$_ep_parts = explode( '=', $_ep );
					if ( 2 === count( $_ep_parts ) ) {
						$_early_ipn[ $_ep_parts[0] ] = $_ep_parts[1];
					}
				}
				$_early_purchase_id = isset( $_early_ipn['purchase_id'] ) ? $_early_ipn['purchase_id'] : '';

				// orderId from Square's redirect is the true Order ID.
				// transactionId is the Payment ID — a different object entirely.
				$checkoutId = isset( $_GET['checkoutId'] ) ? sanitize_text_field( wp_unslash( $_GET['checkoutId'] ) ) : '';
				$orderId    = isset( $_GET['orderId'] )    ? sanitize_text_field( wp_unslash( $_GET['orderId'] ) )    : '';

				// If Square didn't append an orderId (common in sandbox), fall back
				// to the one we saved in the transient at checkout creation time.
				if ( empty( $orderId ) && ! empty( $_early_purchase_id ) ) {
					$orderId = get_transient( 'ms_square_order_' . $_early_purchase_id );
				}

				// Require at least an orderId to proceed.
				if ( empty( $orderId ) ) {
					return;
				}

				// $transactionId kept as alias for the order-retrieve call below.
				$transactionId = $orderId;

				$settings = $this->_settings();
				if ( ! empty( $settings['square_key'] ) && ! empty( $settings['square_accesstoken'] ) ) {
					try {
						try {
							$ipn_parameters = $_early_ipn;
							$purchase_id = isset( $ipn_parameters['purchase_id'] ) ? $ipn_parameters['purchase_id'] : 0;
							$product_id  = isset( $ipn_parameters['pid'] ) ? $ipn_parameters['pid'] : 0;
							// If the buyer_id is empty the result would be 0
							$GLOBALS['buyer_id'] = ( ! empty( $ipn_parameters['buyer_id'] ) && is_numeric( $ipn_parameters['buyer_id'] ) ) ? intval( $ipn_parameters['buyer_id'] ) : 0;

							$products = array();
							if ( ! empty( $music_store_settings['ms_paypal_shopping_cart'] ) ) {
								if ( ! empty( $purchase_id ) ) {
									$products = music_store_getProducts( $purchase_id );
								}
							} elseif ( ! empty( $product_id ) ) {
								$_post = get_post( $product_id );
								if ( is_null( $_post ) ) {
									esc_html_e( 'Non-existent product', 'music-store' );
									exit;
								}

								switch ( $_post->post_type ) {
									case 'ms_song':
										$products[] = new MSSong( $_post->ID );
										break;
									case 'ms_collection':
										$products[] = new MSCollection( $_post->ID );
										break;
									default:
										esc_html_e( 'The product is not a song or collection', 'music-store' );
										exit;
									break;
								}
							}

							$percent       = 0;
							$discount_note = '';
							$base_price    = 0;

							// Walking the products list to get the determine the price applied
							foreach ( $products as $i => $product ) {
								$processed_product             = new stdClass();
								$processed_product->product_id = ( isset( $product->product_id ) ) ? $product->product_id : $product->id;

								if ( isset( $product->price_type ) && 'exclusive' == $product->price_type && ! empty( $product->exclusive_price ) ) {
									$processed_product->exclusive_price_applied = true;
									$processed_product->final_price             = $product->exclusive_price;
									$this->_set_license( 'exclusive' );
								} else {
									if ( function_exists( 'music_store_getValidProductDiscount' ) ) {
											$discount = music_store_getValidProductDiscount( $product->product_id );
									}

									$processed_product->exclusive_price_applied = false;
									$processed_product->final_price             = ( ! empty( $discount ) ) ? $discount->discount : $product->price;
									$processed_product->discount_applied        = ( ! empty( $discount ) && ! empty( $discount->note ) ) ? ' - ' . $discount->note : '';
									$this->_set_license( 'regular' );
								}
								$products[ $i ] = $processed_product;
								$base_price    += $processed_product->final_price;
							}

							// Coupon
							if ( '' != ( $coupon_code = ( ! empty( $ipn_parameters['coupon'] ) ) ? $ipn_parameters['coupon'] : '' ) ) { // phpcs:ignore Squiz.PHP.DisallowMultipleAssignments
								$coupon = $wpdb->get_row(
									$wpdb->prepare( 'SELECT * FROM ' . $wpdb->prefix . MSDB_COUPON . ' WHERE coupon=%s AND (onetime=0 OR times=0)', $coupon_code ) // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
								);

								if ( ! empty( $coupon ) ) {
									$percent = $coupon->discount;
									$wpdb->query(
										$wpdb->prepare( 'UPDATE ' . $wpdb->prefix . MSDB_COUPON . ' SET times=times+1 WHERE coupon=%s', $coupon_code ) // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
									);
									$discount_note = ' - Coupon code: ' . $coupon->coupon . ' discount: ' . $percent . '%';
								}
							}

							// Checks the store discount
							if ( function_exists( 'music_store_getValidStoreDiscount' ) ) {
								$store_discount = music_store_getValidStoreDiscount( $base_price );
								if ( $store_discount && $percent < $store_discount->discount ) {
									$percent       = $store_discount->discount;
									$discount_note = ' - ' . $store_discount->note;
									$coupon_code   = '';
								}
							}

							$amount = $base_price * ( 100 - $percent );
							if ( function_exists( 'music_store_apply_taxes' ) ) {
								$amount = music_store_apply_taxes( $amount );
							}

							$is_sandbox = ! $settings['mode'];

							$body = array(
								'order_ids' => array( $transactionId ),
								'location_id' => $settings['square_key']
							);

							$api_result = $this->_square_api_call(
								'/v2/orders/batch-retrieve',
								$body,
								$settings['square_accesstoken'],
								$is_sandbox
							);

							if ( ! $api_result['success'] ) {
								echo '<p>Square: ' . esc_html__( 'Failed to process credit card. Error message', 'music-store' ) . ': <strong>' . wp_kses_post( $api_result['error'] ) . '</strong></p>';
								echo '<p>' . wp_kses_post( __( 'Please <a href="javascript:window.history.back();">go back and try again</a>', 'music-store' ) ) . '</p>';
								$this->_exit();
							}

							$orders = isset( $api_result['data']['orders'] ) ? $api_result['data']['orders'] : array();

							if ( count( $orders ) ) {
								$order       = $orders[0];
								$order_state = isset( $order['state'] ) ? $order['state'] : '';
								$line_items  = isset( $order['line_items'] ) ? $order['line_items'] : array();
								$total_money = isset( $order['total_money'] ) ? $order['total_money'] : array();

								// In sandbox, orders can remain OPEN even though the payment is COMPLETED.
								// Calling /pay returns 'The order is already paid' (HTTP 400) in that case.
								// So we verify via the Payments API: if any attached payment is COMPLETED,
								// that is sufficient proof — no need to call /pay at all.
								if ( $is_sandbox && 'OPEN' === $order_state ) {
									$payments_result = $this->_square_api_call(
										'/v2/payments?order_id=' . rawurlencode( $transactionId ),
										array(),
										$settings['square_accesstoken'],
										$is_sandbox,
										'GET'
									);

									if ( $payments_result['success'] && ! empty( $payments_result['data']['payments'] ) ) {
										foreach ( $payments_result['data']['payments'] as $sq_payment ) {
											if ( isset( $sq_payment['status'] ) && 'COMPLETED' === $sq_payment['status'] ) {
												$order_state = 'COMPLETED';
												break;
											}
										}
									}
								}

								if ( 'COMPLETED' === $order_state && count( $line_items ) ) {
									$item_name   = isset( $line_items[0]['name'] ) ? $line_items[0]['name'] : '';
									$user        = ! empty( $ipn_parameters['buyer_id'] ) && is_numeric( $ipn_parameters['buyer_id'] ) ? get_userdata( intval( $ipn_parameters['buyer_id'] ) ) : false;
									$payer_email = ( $user ) ? $user->user_email : '';
									$paid_amount = isset( $total_money['amount'] ) ? intval( $total_money['amount'] ) : 0;

									if ( $amount <= $paid_amount ) {
										$payment_gateway_data = json_encode( $order );

										foreach ( $products as $product ) {
											$note = strip_tags( ( ( ! empty( $product->discount_applied ) ) ? $product->discount_applied : '' ) . $discount_note );

											if (
												function_exists( 'music_store_register_purchase' ) &&
												music_store_register_purchase(
													$product->product_id,
													$purchase_id,
													$payer_email,
													round( $product->final_price * ( 100 - $percent ) / 100, 2 ),
													$payment_gateway_data,
													$note
												)
											) {
												if ( $product->exclusive_price_applied ) {
													$wpdb->query(
														$wpdb->prepare( 'UPDATE ' . $wpdb->prefix . MSDB_POST_DATA . ' SET purchases=purchases+1, purchased_exclusively=1 WHERE id=%d', $product->product_id )
													);
													$wpdb->query(
														$wpdb->prepare( 'UPDATE ' . $wpdb->posts . " SET post_status='pexclusively' WHERE ID=%d", $product->product_id )
													);
												} else {
													$wpdb->query(
														$wpdb->prepare( 'UPDATE ' . $wpdb->prefix . MSDB_POST_DATA . ' SET purchases=purchases+1 WHERE id=%d', $product->product_id )
													);
												}
											}
										}
										if ( function_exists( 'music_store_removeCart' ) ) {
											music_store_removeCart( $purchase_id );
										}
										// Clean up the saved order transient.
										delete_transient( 'ms_square_order_' . $purchase_id );
										if ( function_exists( 'music_store_send_emails' ) ) {
											music_store_send_emails(
												array(
													'item_name'     => $item_name,
													'currency'      => $music_store_settings['ms_paypal_currency'],
													'purchase_id'   => $purchase_id,
													'amount'        => number_format( $amount / 100, 2 ),
													'payer_email'   => $payer_email,
												),
												$this->licenses
											);
										}

										$_POST['ms_purchase_id']    = $purchase_id;
										$_POST['ms_payment_amount'] = number_format( $amount / 100, 2 );

										do_action( 'musicstore_payment_received', $_POST, $products );

										$returnurl  = $GLOBALS['music_store']->_ms_create_pages( 'ms-download-page', 'Download Page' );
										$returnurl .= ( ( strpos( $returnurl, '?' ) === false ) ? '?' : '&' ) . 'ms-action=download';
										$returnurl .= '&purchase_id=' . $purchase_id;

										if ( ! empty( $returnurl ) ) {

											if ( ! headers_sent() ) {
												header( 'Location: ' . $returnurl );
											} else {
												print '<script>document.location.href="' . str_replace( '&amp;', '&', esc_js( $returnurl ) ) . '";</script>';
											}
											$this->_exit();
										}
									}
								}
						} else {
								echo '<p>Square: ' . esc_html__( 'Failed to retrieve order details', 'music-store' ) . '</p>';
								echo '<p>' . wp_kses_post( __( 'Please <a href="javascript:window.history.back();">go back and try again</a>', 'music-store' ) ) . '</p>';
								$this->_exit();
							}
						} catch ( Exception $e ) {
							echo '<p>Square: ' . esc_html__( 'Failed to process credit card. Error message', 'music-store' ) . ': <strong>' . wp_kses_post( $e->getMessage() ) . '</strong></p>';
							echo '<p>' . wp_kses_post( __( 'Please <a href="javascript:window.history.back();">go back and try again</a>', 'music-store' ) ) . '</p>';
							$this->_exit();
						}
					} catch ( Exception $e ) {
						echo '<p>Square: ' . esc_html__( 'Failed to process credit card. Error message', 'music-store' ) . ': <strong>' . wp_kses_post( $e->getMessage() ) . '</strong></p>';
						echo '<p>' . wp_kses_post( __( 'Please <a href="javascript:window.history.back();">go back and try again</a>', 'music-store' ) ) . '</p>';
						$this->_exit();
					}
				}
			}
		} // end check_payment
	} // End MUSIC_STORE_SQUARE_ADDON
}
MUSIC_STORE_SQUARE_ADDON::init();
