<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'MS_Email_Diagnostic' ) ) {

	class MS_Email_Diagnostic {

		const NONCE_ACTION = 'ms_email_diagnostics';
		const NONCE_NAME   = 'ms_email_diagnostics_nonce';

		private static $mail_error = null;

		public static function init() {
			add_action( 'wp_ajax_ms_email_diagnostics', array( __CLASS__, 'handle_ajax_request' ) );
			add_action( 'musicstore_after_notification_settings', array( __CLASS__, 'render_settings_block' ) );
		}

		public static function enqueue_assets() {
			wp_enqueue_script( 'ms-email-diagnostic-script', plugin_dir_url( __FILE__ ) . '../ms-script/ms-email-diagnostic.js', array( 'jquery' ), MusicStore::$version, true );
			wp_localize_script( 'ms-email-diagnostic-script', 'ms_email_diagnostic', array(
				'ajaxUrl'  => admin_url( 'admin-ajax.php' ),
				'nonce'    => wp_create_nonce( self::NONCE_ACTION ),
				'nonceKey' => self::NONCE_NAME,
				'i18n'     => array(
					'running'           => __( 'Running diagnostics...', 'music-store' ),
					'success'           => __( 'Email sent successfully!', 'music-store' ),
					'send_failed'       => __( 'Email sending failed.', 'music-store' ),
					'invalid_address'   => __( 'Invalid email address.', 'music-store' ),
					'not_allowed'       => __( 'Diagnostics not permitted.', 'music-store' ),
					'not_started'       => __( 'Diagnostics not started.', 'music-store' ),
					'failed'            => __( 'The diagnostics could not be completed.', 'music-store' ),
					'missing_addresses' => __( 'Please enter both From and To email addresses.', 'music-store' )
				)
			) );
		}

		public static function capture_mail_error( $wp_error ) {
			self::$mail_error = $wp_error;
		}

		public static function render_settings_block() {
			global $music_store_settings;

			if ( ! current_user_can( 'manage_options' ) ) {
				return;
			}

			self::enqueue_assets();

			$from_email = isset( $music_store_settings['ms_notification_from_email'] ) ? $music_store_settings['ms_notification_from_email'] : '';
			?>
			<div class="ms-email-diagnostics" style="margin-top:20px;border:1px solid #F0AD4E;background:#fff;padding:10px;box-sizing:border-box;">
				<p style="margin:0 0 10px;">
					<?php
					echo esc_html__( 'If you or your buyers are not receiving notification emails, they may be blocked by the web server.', 'music-store' );
					echo ' <strong style="font-size:120%;">';
					echo esc_html__( 'We recommend installing an SMTP plugin from the WordPress plugin directory and configuring it to use your hosting provider\'s SMTP server. This usually restores reliable email delivery.', 'music-store' );
					echo '</strong>';
					?>
				</p>
				<p style="margin:0 0 15px;">
					<a href="<?php echo esc_url( 'https://wordpress.org/plugins/smtp/' ); ?>" target="_blank" rel="noopener noreferrer" style="font-size:120%;"><?php echo esc_html( 'https://wordpress.org/plugins/smtp/' ); ?></a>
				</p>
				<h4 style="margin:0 0 10px;"><?php esc_html_e( 'Email Delivery Diagnostics', 'music-store' ); ?></h4>
				<p style="margin:0 0 10px;font-style:italic;"><?php esc_html_e( 'Send a test email to verify that the store is able to deliver emails and to display any delivery error.', 'music-store' ); ?></p>
				<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
					<input type="text" id="ms_diagnostic_from_email" size="40" placeholder="<?php esc_attr_e( 'From Address', 'music-store' ); ?>" value="<?php echo esc_attr( $from_email ); ?>" />
					<input type="text" id="ms_diagnostic_to_email" size="40" placeholder="<?php esc_attr_e( 'To Address', 'music-store' ); ?>" />
					<button type="button" id="ms_run_email_diagnostics" class="button button-primary"><?php esc_html_e( 'Run Diagnostics', 'music-store' ); ?></button>
				</div>
				<div id="ms_email_diagnostics_result" class="ms-diagnostic-result" style="display:none;margin-top:15px;padding:12px 14px;border-left:4px solid #2271b1;background:#f0f6fc;border-radius:3px;">
					<div style="display:flex;align-items:flex-start;gap:8px;">
						<span class="ms-diagnostic-result-icon" style="font-size:15px;line-height:1.4;font-weight:700;"></span>
						<div style="flex:1;min-width:0;">
							<div class="ms-diagnostic-result-headline" style="font-weight:600;font-size:14px;line-height:1.4;"></div>
							<div class="ms-diagnostic-result-detail" style="margin-top:6px;font-size:13px;line-height:1.5;word-break:break-word;"></div>
						</div>
					</div>
				</div>
			</div>
			<?php
		}

		public static function handle_ajax_request() {
			if ( ! current_user_can( 'manage_options' ) ) {
				wp_send_json_error( array( 'code' => 'not_allowed', 'error' => __( 'The current user cannot run the email diagnostics.', 'music-store' ) ), 403 );
			}

			check_ajax_referer( self::NONCE_ACTION, self::NONCE_NAME );

			$from_email = isset( $_POST['from_email'] ) ? sanitize_email( wp_unslash( $_POST['from_email'] ) ) : '';
			$to_email   = isset( $_POST['to_email'] ) ? sanitize_email( wp_unslash( $_POST['to_email'] ) ) : '';

			if ( ! is_email( $from_email ) || ! is_email( $to_email ) ) {
				wp_send_json_error( array( 'code' => 'invalid_address', 'error' => __( 'Valid "from" and "to" email addresses are required.', 'music-store' ) ) );
			}

			self::$mail_error = null;
			add_action( 'wp_mail_failed', array( __CLASS__, 'capture_mail_error' ) );

			$subject = __( 'Music Store Email Diagnostics Test', 'music-store' );
			$message = __( 'This is a test email sent from the Music Store plugin to verify the email delivery configuration.', 'music-store' );
			$headers = array(
				'Content-Type: text/html; charset=UTF-8',
				'From: ' . $from_email
			);

			$sent    = false;
			$failure = '';

			try {
				$sent = wp_mail( $to_email, $subject, $message, $headers );
			} catch ( Throwable $e ) {
				$failure = $e->getMessage();
			}

			remove_action( 'wp_mail_failed', array( __CLASS__, 'capture_mail_error' ) );

			if ( $sent && empty( $failure ) ) {
				wp_send_json_success( array( 'email_sent' => true ) );
			}

			if ( self::$mail_error instanceof WP_Error ) {
				$failure = self::$mail_error->get_error_message();
			}

			$error = empty( $failure ) ? __( 'Unknown mail transport error.', 'music-store' ) : $failure;

			wp_send_json_error( array( 'code' => 'send_failed', 'error' => $error ) );
		}
	}

	MS_Email_Diagnostic::init();
}
