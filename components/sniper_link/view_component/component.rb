# frozen_string_literal: true

module SniperLink
  # Wires the `sniper-link` Stimulus controller: a wrapper with a link that opens the reader's inbox,
  # searched for your email, and a fallback line for providers without a link.
  #
  #   <%= render SniperLink::Component.new(email: user.email, from: "hello@example.com") %>
  #   <%= render SniperLink::Component.new(email: user.email, from: "example.com", variant: :inline) do %>
  #     <p>Confirm your email to keep using Acme.</p>
  #   <% end %>
  #
  # Content passed as a block goes before the link. Only values that differ from the controller defaults are written.
  class Component < ViewComponent::Base
    VARIANTS = %i[button inline none].freeze

    # Same defaults as sniper_link_controller.js.
    DEFAULT_NEWER_THAN = "1d"
    DEFAULT_LABEL = "Open {provider}"
    DEFAULT_FAVICON_URL = "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https%3A%2F%2F{domain}&size=64"
    DEFAULT_FALLBACK = "Check your inbox for our email."

    LINK_CLASSES = {
      button: "flex w-full items-center justify-center gap-2 rounded-lg border border-black/10 bg-white px-3.5 py-2 text-sm font-medium " \
              "text-neutral-800 shadow-xs transition-colors duration-150 ease-out select-none hover:bg-neutral-50 focus-visible:outline-2 " \
              "focus-visible:outline-offset-2 focus-visible:outline-neutral-600 dark:border-white/10 dark:bg-neutral-800 dark:text-neutral-100 " \
              "dark:hover:bg-neutral-700 dark:focus-visible:outline-neutral-200",
      inline: "-my-1 -mr-2 flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-neutral-900 transition-colors " \
              "duration-150 ease-out hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-600 " \
              "dark:text-white dark:hover:bg-white/10 dark:focus-visible:outline-neutral-200",
      none: nil
    }.freeze
    ICON_CLASSES = { button: "size-4 shrink-0 *:size-full", inline: "size-3.5 shrink-0 *:size-full", none: "inline-block size-4 shrink-0 align-middle *:size-full" }.freeze
    FALLBACK_CLASSES = {
      button: "text-center text-sm text-neutral-500 dark:text-neutral-400",
      inline: "shrink-0 text-sm text-neutral-500 dark:text-neutral-400",
      none: nil
    }.freeze
    ARROW_ICON = '<svg xmlns="http://www.w3.org/2000/svg" class="size-3.5 shrink-0 text-neutral-400 dark:text-neutral-500" viewBox="0 0 18 18" ' \
                 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' \
                 '<path d="M5.25 12.75l7.5-7.5"></path><path d="M6.75 5.25h6v6"></path></svg>'

    attr_reader :variant, :tag_name, :fallback

    # @param email [String] The address you emailed. Leave it blank to fill it live from an input target in the block
    # @param from [String] Your sender: an address (hello@example.com) or a domain (example.com)
    # @param subject [String] Narrows the Gmail search to this subject
    # @param newer_than [String] Gmail only: how recent the email is ("1d"). "" searches all time
    # @param provider [String, Symbol] Force a provider id (:gmail, :outlook…) when you know it server-side
    # @param label [String] Link text; {provider} becomes the provider's name ("Open {provider}")
    # @param favicon_url [String] Favicon URL template with {domain}; "" shows a plain email icon instead
    # @param variant [Symbol] :button (full-width button), :inline (compact link for a banner) or :none (unstyled)
    # @param fallback [String, false] Line shown when the provider has no link (unknown or custom domain). false: none
    # @param tag [Symbol] Wrapper element (:div)
    # @param classes [String] Extra wrapper classes
    # @param link_classes [String] Extra link classes
    # @param fallback_classes [String] Extra fallback classes
    # @param html [Hash] Extra wrapper attributes (id, data, aria…). Extra data controllers and actions are added, not replaced
    def initialize(email: nil, from: nil, subject: nil, newer_than: nil, provider: nil, label: nil, favicon_url: nil, variant: :button,
                   fallback: DEFAULT_FALLBACK, tag: :div, classes: nil, link_classes: nil, fallback_classes: nil, html: {})
      super()
      @texts = { email:, from:, subject:, provider: }.transform_values { |text| text.to_s.strip.presence }
      @newer_than = newer_than&.to_s
      @label = label.presence&.to_s
      @favicon_url = favicon_url&.to_s
      @variant = pick(:variant, variant, VARIANTS)
      raise ArgumentError, "fallback must be text or false" if fallback == true

      @fallback = fallback.presence
      @tag_name = tag.to_sym
      @classes = classes
      @link_classes = link_classes
      @fallback_classes = fallback_classes
      @html = html
    end

    def element_attributes
      data = { controller: "sniper-link" }.merge(values)

      extra_data = (@html[:data] || {}).dup
      # Extra controllers and actions run alongside the sniper link, they don't replace it.
      data[:controller] = [data[:controller], extra_data.delete(:controller)].compact.join(" ")
      data[:action] = extra_data.delete(:action).presence

      @html.merge(
        class: [@classes, @html[:class]].compact.join(" ").presence,
        data: data.merge(extra_data).compact
      ).compact
    end

    def link_class
      [LINK_CLASSES[@variant], @link_classes].compact.join(" ").presence
    end

    def icon_class
      ICON_CLASSES[@variant]
    end

    def fallback_class
      [FALLBACK_CLASSES[@variant], @fallback_classes].compact.join(" ").presence
    end

    # Shown until the controller writes the provider's name, and only while the link is visible.
    def placeholder_label
      (@label || DEFAULT_LABEL).gsub("{provider}", "your inbox")
    end

    def fallback_tag
      @variant == :inline ? :span : :p
    end

    def arrow_icon
      ARROW_ICON.html_safe
    end

    private

    # Only what differs from the controller defaults.
    def values
      values = {}
      @texts.each { |option, text| values[:"sniper_link_#{option}_value"] = text if text }
      values[:sniper_link_newer_than_value] = @newer_than unless @newer_than.nil? || @newer_than == DEFAULT_NEWER_THAN
      values[:sniper_link_label_value] = @label unless @label.nil? || @label == DEFAULT_LABEL
      values[:sniper_link_favicon_url_value] = @favicon_url unless @favicon_url.nil? || @favicon_url == DEFAULT_FAVICON_URL
      values
    end

    def pick(option, given, allowed)
      symbol = given.to_s.to_sym
      raise ArgumentError, "#{option} must be one of #{allowed.join(', ')}" unless allowed.include?(symbol)

      symbol
    end
  end
end
