jQuery(
	function( $ )
	{
		// Menu header.
		// The filters live behind a handle, so the handle has to behave like a
		// real disclosure button: it is focusable, it reports its state, it can
		// be closed with the keyboard and it is labelled for screen readers.
		if( !$('.music-store-filters').is(':empty') )
		{
			$('.music-store-filters').attr( 'id', 'ms-store-filters' );

			$('.music-store-header').prepend(
				'<button type="button" class="header-handle" aria-expanded="false" aria-controls="ms-store-filters">' +
					'<span class="header-handle-text">Filters</span>' +
				'</button>'
			);

			$(document)
				.on(
					'click',
					'.music-store-header .header-handle',
					function()
					{
						var handle = $(this);
						var filters = $('.music-store-filters');
						var open = filters.hasClass( 'open' );

						filters.toggleClass( 'open', !open );
						handle.attr( 'aria-expanded', open ? 'false' : 'true' );
					}
				);

			$(document)
				.on(
					'keydown',
					'.music-store-header .header-handle',
					function( e )
					{
						if( 'Escape' === e.key || 27 === e.keyCode )
						{
							$('.music-store-filters').removeClass( 'open' );
							$(this).attr( 'aria-expanded', 'false' );
						}
					}
				);
		}

		$(document)
			.on(
				'mouseover',
				'.collection-payment-buttons input[type="image"],.song-payment-buttons input[type="image"],.track-button input[type="image"]',
				function()
				{
					var me = $(this);
					if( !me.hasClass('rotate-in-hor'))
					{
						$(this).addClass('rotate-in-hor');
						setTimeout(
							function()
							{
								me.removeClass('rotate-in-hor');
							},
							1000
						);
					}

				}
			);

		// Set buttons classes
		$('.ms-shopping-cart-list .button,.ms-shopping-cart-list .button,.ms-shopping-cart-resume .button').addClass('bttn-stretch bttn-sm bttn-primary').removeClass('button').wrap('<span class="bttn-stretch bttn-sm bttn-primary" style="margin-top: -6px !important;"></span>');
	}
);
