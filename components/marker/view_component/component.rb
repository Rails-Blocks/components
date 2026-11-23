# frozen_string_literal: true

module Marker
  # A small line between messages in a conversation: an inline note, a labeled separator or a bordered row.
  #
  #   <%= render Marker::Component.new(text: "Explored 4 files") %>
  #   <%= render Marker::Component.new(text: "Today", variant: :separator) %>
  #   <%= render Marker::Component.new(text: "Thinking…", status: true, shimmer: true) %>
  #
  #   <%= render Marker::Component.new(text: "Explored 4 files") do |marker| %>
  #     <% marker.with_icon do %><svg class="size-4 shrink-0" aria-hidden="true">…</svg><% end %>
  #     <% marker.with_details do %><ul>…</ul><% end %>
  #   <% end %>
  #
  # - Static markers are plain HTML and need no JavaScript. Only markers with details use the marker controller.
  # - status: true adds role="status" so assistive tech announces progress markers when they appear or change.
  # - Separator markers keep the container role-free: the lines are decorative pseudo-elements and the label
  #   is read as ordinary text.
  # - href: renders the marker as a link (default and border variants).
  # - For live markers that swap between running, done and failed views, copy the plain ERB example
  #   (app/views/components/marker/_9_live_marker.html.erb).
  class Component < ViewComponent::Base
    VARIANTS = %i[default separator border].freeze
    ALIGNS = %i[center start end].freeze

    BASE_CLASSES = "flex items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400"
    BORDER_CLASSES = "border-b border-black/10 py-3 dark:border-white/10"
    LINK_CLASSES = "group -mx-2 rounded-md px-2 py-1.5 transition-colors duration-150 ease-out hover:bg-neutral-100 hover:text-neutral-900 " \
                   "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-600 dark:hover:bg-neutral-800 " \
                   "dark:hover:text-white dark:focus-visible:outline-neutral-200"
    SEPARATOR_CLASSES = "flex items-center gap-3 text-xs font-medium text-neutral-500 dark:text-neutral-400"
    # The lines on each side of a separator label, written out in full so Tailwind can find every class.
    LINE_BEFORE_CLASSES = "before:h-px before:flex-1 before:bg-black/10 dark:before:bg-white/10"
    LINE_AFTER_CLASSES = "after:h-px after:flex-1 after:bg-black/10 dark:after:bg-white/10"
    SHIMMER_CLASSES = "bg-linear-to-r from-neutral-400 from-35% via-neutral-950 via-50% to-neutral-400 to-65% bg-[length:250%_100%] " \
                      "bg-[position:100%_0] bg-clip-text text-transparent motion-safe:animate-marker-shimmer dark:from-neutral-400 " \
                      "dark:from-40% dark:via-white dark:to-neutral-400 dark:to-60%"
    TRIGGER_CLASSES = "group -mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-neutral-500 transition-colors duration-150 " \
                      "ease-out hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-600 " \
                      "aria-expanded:text-neutral-900 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-neutral-200 " \
                      "dark:aria-expanded:text-white"
    CHEVRON = <<~SVG.squish.html_safe
      <svg xmlns="http://www.w3.org/2000/svg" class="size-3.5 shrink-0 transition-[rotate] duration-200 ease-out group-aria-expanded:rotate-90
      motion-reduce:transition-none" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"
      stroke-linejoin="round" aria-hidden="true"><path d="M6.75 3.75L12 9l-5.25 5.25"></path></svg>
    SVG
    DETAILS_CLASSES = "ml-2 border-l border-black/10 py-2 pl-4 text-sm text-neutral-500 dark:border-white/10 dark:text-neutral-400"

    # Decorative icon before the text. Size it size-4 (size-3.5 in separator markers) and add aria-hidden="true".
    renders_one :icon
    # Content after the text: a time, a counter or a small button (Restore, Retry).
    renders_one :trailing
    # Hidden details revealed by clicking the marker. Turns the marker into a disclosure button.
    renders_one :details

    # @param text [String] The marker text. A block works too (links, code, bold names).
    # @param variant [Symbol] :default (inline note), :separator (label between two lines) or :border (row with a bottom border)
    # @param align [Symbol] Separator label position: :center (default), :start or :end
    # @param status [Boolean] Adds role="status" so progress markers are announced
    # @param shimmer [Boolean] Slides a shimmer across the text (CSS only, still for reduced motion)
    # @param href [String] Renders the marker as a link
    # @param open [Boolean] Whether the details start expanded
    # @param classes [String] Extra classes on the outer element
    # @param html [Hash] Extra attributes on the outer element (id, data, aria…). They override the defaults.
    def initialize(text: nil, variant: :default, align: :center, status: false, shimmer: false, href: nil, open: false, classes: nil, html: {})
      super()
      @text = text
      @variant = VARIANTS.include?(variant&.to_sym) ? variant.to_sym : :default
      @align = ALIGNS.include?(align&.to_sym) ? align.to_sym : :center
      @status = status
      @shimmer = shimmer
      @href = href
      @open = open
      @classes = classes
      @html = html
    end

    def call
      if details?
        disclosure
      elsif separator?
        tag.div(separator_label, **attributes(separator_classes))
      elsif @href
        link_to(@href, **attributes(marker_classes(LINK_CLASSES))) { safe_join([icon, text_tag, trailing_tag].compact) }
      else
        tag.div(safe_join([icon, text_tag, trailing_tag].compact), **attributes(marker_classes))
      end
    end

    private

    def separator?
      @variant == :separator
    end

    def text_content
      @text_content ||= content.presence || @text
    end

    def text_tag
      tag.span(text_content, class: (SHIMMER_CLASSES if @shimmer))
    end

    def trailing_tag
      tag.span(trailing, class: "ml-auto flex shrink-0 items-center") if trailing?
    end

    def separator_label
      label = tag.span(safe_join([icon, tag.span(text_content, class: (SHIMMER_CLASSES if @shimmer))].compact), class: "flex items-center gap-1.5")
      return label unless trailing?

      tag.div(safe_join([label, trailing]), class: "flex items-center gap-1")
    end

    def disclosure
      panel_id = @html[:id] ? "#{@html[:id]}-details" : "marker-details-#{SecureRandom.hex(4)}"
      wrapper = { class: [@classes].compact_blank.join(" ").presence, data: { controller: "marker", marker_open_value: @open } }
      wrapper[:role] = "status" if @status

      trigger = tag.button(
        safe_join([icon, text_tag, chevron].compact),
        type: "button",
        class: TRIGGER_CLASSES,
        aria: { expanded: @open.to_s, controls: panel_id },
        data: { marker_target: "trigger", action: "marker#toggle" }
      )
      panel = tag.div(tag.div(details, class: DETAILS_CLASSES), id: panel_id, hidden: !@open, class: "overflow-hidden", data: { marker_target: "panel" })

      tag.div(safe_join([trailing? ? tag.div(safe_join([trigger, trailing_tag]), class: "flex items-center gap-2") : trigger, panel]), **wrapper.deep_merge(@html))
    end

    def chevron
      CHEVRON
    end

    def marker_classes(extra = nil)
      [BASE_CLASSES, (BORDER_CLASSES if @variant == :border), extra, @classes].compact_blank.join(" ")
    end

    def separator_classes
      [SEPARATOR_CLASSES, (LINE_BEFORE_CLASSES unless @align == :start), (LINE_AFTER_CLASSES unless @align == :end), @classes].compact_blank.join(" ")
    end

    def attributes(classes)
      attrs = { class: classes }
      attrs[:role] = "status" if @status
      attrs.deep_merge(@html)
    end
  end
end
