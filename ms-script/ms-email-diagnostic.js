(function ($) {
    'use strict';

    var THEMES = {
        success: { color: '#1a6f2e', background: '#edfaef', border: '#00a32a', icon: '✓' },
        error: { color: '#8a2424', background: '#fcf0f1', border: '#d63638', icon: '✗' },
        info: { color: '#135e96', background: '#f0f6fc', border: '#2271b1', icon: '⋯' }
    };

    function showResult($result, theme, headline, detail) {
        var style = THEMES[theme] || THEMES.info;

        $result
            .css({
                display: 'block',
                color: style.color,
                background: style.background,
                borderLeftColor: style.border
            })
            .find('.ms-diagnostic-result-icon')
            .text(style.icon);

        $result.find('.ms-diagnostic-result-headline').text(headline);
        $result.find('.ms-diagnostic-result-detail').text(detail || '').toggle(!!detail);
    }

    function failWith($result, response) {
        var data = (response && response.data) || {};
        var headline = ms_email_diagnostic.i18n.failed;

        if (data.code === 'not_allowed') {
            headline = ms_email_diagnostic.i18n.not_allowed;
        } else if (data.code === 'invalid_address') {
            headline = ms_email_diagnostic.i18n.invalid_address;
        } else if (data.code === 'send_failed') {
            headline = ms_email_diagnostic.i18n.send_failed;
        }

        showResult($result, 'error', headline, data.error || '');
    }

    $(function () {
        $('#ms_run_email_diagnostics').on('click', function () {
            var $button = $(this);
            var $result = $('#ms_email_diagnostics_result');
            var fromAddress = $.trim($('#ms_diagnostic_from_email').val());
            var toAddress = $.trim($('#ms_diagnostic_to_email').val());

            if (!fromAddress || !toAddress) {
                showResult($result, 'error', ms_email_diagnostic.i18n.not_started, ms_email_diagnostic.i18n.missing_addresses);
                return;
            }

            $button.prop('disabled', true);
            showResult($result, 'info', ms_email_diagnostic.i18n.running, '');

            var payload = {
                action: 'ms_email_diagnostics',
                from_email: fromAddress,
                to_email: toAddress
            };
            payload[ms_email_diagnostic.nonceKey] = ms_email_diagnostic.nonce;

            $.post(ms_email_diagnostic.ajaxUrl, payload).done(function (response) {
                if (response && response.success && response.data && response.data.email_sent) {
                    showResult($result, 'success', ms_email_diagnostic.i18n.success, '');
                } else {
                    failWith($result, response);
                }
            }).fail(function (xhr) {
                failWith($result, xhr && xhr.responseJSON);
            }).always(function () {
                $button.prop('disabled', false);
            });
        });
    });
})(jQuery);
