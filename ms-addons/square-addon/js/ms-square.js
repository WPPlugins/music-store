function ms_square_form_generator(product_name, amount, currency, notifyurl, returnurl)
{
	var $ = jQuery,
		inputStyles = {
			backgroundColor: 'transparent',
			color: '#333333',
			fontFamily: '"Helvetica Neue", "Helvetica", sans-serif',
			fontSize: '16px',
			fontWeight: '400',
			placeholderColor: '#8594A7',
			placeholderFontWeight: '400',
			padding: '16px',
			_webkitFontSmoothing: 'antialiased',
			_mozOsxFontSmoothing: 'grayscale'
		},
		paymentForm = new SqPaymentForm({
		applicationId: applicationId,
		inputClass: 'sq-input',
		inputStyles: [inputStyles],
		googlePay: { elementId: 'sq-google-pay' },
		applePay: { elementId: 'sq-apple-pay' },
		masterpass: { elementId: 'sq-masterpass' },
		cardNumber: {
			elementId: 'sq-card-number',
			placeholder: '**** **** **** ****'
		},
		cvv: {
			elementId: 'sq-cvv',
			placeholder: 'CVV'
		},
		expirationDate: {
			elementId: 'sq-expiration-date',
			placeholder: 'MM/YY'
		},
		postalCode: false,
		email: {elementId: 'sq-email'},
		callbacks: {
			paymentFormLoaded: function()
			{
				$('#ms_email').css(inputStyles);
				delete ms_loading_square_form;
			},
			methodsSupported: function (methods)
			{
				var walletBox = document.getElementById('sq-walletbox');
				walletBox.style.display = (!methods.masterpass && !methods.applePay && !methods.googlePay) ? 'none' : 'block';

				if (methods.googlePay === true)
				{
					var googlePayBtn = document.getElementById('sq-google-pay');
					googlePayBtn.style.display = 'inline-block';
				}

				if (methods.applePay === true)
				{
					var applePayBtn = document.getElementById('sq-apple-pay');
					applePayBtn.style.display = 'inline-block';
				}

				if (methods.masterpass === true)
				{
					var masterpassBtn = document.getElementById('sq-masterpass');
					masterpassBtn.style.display = 'inline-block';
				}

				$('.sq-payment-form')
				.css('visibility', 'visible');

				$(document).on('click', '.sq-close-form', function(){$('.sq-payment-form').remove();});
			},

			createPaymentRequest: function ()
			{

				return {
					requestShippingAddress: false,
					requestBillingInfo: true,
					shippingContact:
					{
						email: "jsmith@example.com"
					},
					currencyCode: currency,
					total: {
						label: product_name,
						amount: amount,
						pending: false
					},
					lineItems: [
						{
							label: product_name,
							amount: amount,
							pending: false
						}
					]
				};
			},

			cardNonceResponseReceived: function(errors, nonce, cardData, billingContact, shippingContact)
			{
				if (errors)
				{
					var error_html = "";
					for (var i=0; i<errors.length; i++)
					{
						error_html += "<p>" + errors[i].message + "</p>";
					}
					document.getElementById("error").innerHTML = error_html;
					delete ms_processing_square_form;
				}
				else
				{
					document.getElementById("error").innerHTML = "";
					document.getElementById('card-nonce').value = nonce;
					$.ajax({
						method: 'POST',
						url: notifyurl+'&ms_square_ipncheck='+nonce,
						data:{'payer_email': $.trim($('#ms_email').val()), 'item_name': product_name},
						headers: {'X-Alt-Referer': document.referrer},
						success: function(data)
						{
							if(data == 'ok') document.location.href=returnurl;
							else document.getElementById("error").innerHTML = data;
							delete ms_processing_square_form;
						}
					});
				}
			}
		}
	});

	window.msOnGetCardNonce = function(event)
	{
		event.preventDefault();
		var email = $.trim($('#ms_email').val());
		if(email != '')
			if(typeof ms_processing_square_form != 'undefined') return;
			else
			{
				ms_processing_square_form = 1;
				paymentForm.requestCardNonce();
			}
	};

	paymentForm.build();
}
