# frozen_string_literal: true

module Message
  # One message in a conversation: alignment, bubble corners, avatar, author, reply quote,
  # attachment, reactions, delivery status and the hover / press-and-hold actions.
  #
  #   <%= render Message::Component.new(direction: :incoming, author: "Olivia Martin", text: "Morning!") %>
  #
  #   <% messages.each_with_index do |message, index| %>
  #     <%= render Message::Component.new(
  #           id: message.id, direction: message.user == current_user ? :outgoing : :incoming,
  #           position: Message::Component.position_in_group(messages, index) { |m| m.user_id },
  #           author: message.user.name, avatar: message.user.avatar_url, text: message.body,
  #           actions: true) %>
  #   <% end %>
  #
  # Interactive features (actions, reactions) need the `message` Stimulus controller on an
  # ancestor, plus one Message::Component::MenuComponent inside it.
  class Component < ViewComponent::Base
    DIRECTIONS = %i[incoming outgoing].freeze
    POSITIONS = %i[single first middle last].freeze
    STATUSES = %i[sending delivered read failed].freeze
    TOOLBAR_ACTIONS = %i[react reply menu].freeze
    TAILS = %i[corner curved wedge none].freeze

    # SVG tails, filled with the bubble color (TAIL_COLORS). Drawn for incoming, mirrored for outgoing.
    TAIL_PATHS = {
      curved: { view_box: "0 0 22 20", size: "h-5 w-[22px]", edge: "bottom-0", side: { incoming: "-left-1.5", outgoing: "-right-1.5 -scale-x-100" }, d: "M6 4C6 12 4.6 17 0 20C3.8 20.3 7.6 19.4 10.4 17.5C12.8 19.2 15.8 20 22 20A17 17 0 0 1 6 4Z" },
      wedge: { view_box: "0 0 26 16", size: "h-4 w-[26px]", edge: "bottom-0", side: { incoming: "-left-2.5", outgoing: "-right-2.5 -scale-x-100" }, d: "M10 0C10 7 8 11 3 13.4C1 14.3 1.4 16 3.4 16H26A17 17 0 0 1 10 0Z" }
    }.freeze

    TAIL_COLORS = {
      solid: "text-neutral-900 dark:text-white",
      muted: "text-neutral-100 dark:text-neutral-800",
      tinted: "text-red-50 dark:text-red-950/60",
      destructive: "text-red-50 dark:text-red-500/15"
    }.freeze

    # Squared corners on the sender's side. The tail (bottom corner) sits on the last bubble of a group.
    CORNERS = {
      incoming: { single: "rounded-bl-md", first: "rounded-bl-md", middle: "rounded-l-md", last: "rounded-l-md" },
      outgoing: { single: "rounded-br-md", first: "rounded-br-md", middle: "rounded-r-md", last: "rounded-r-md" }
    }.freeze

    # Bubble surfaces. Without a variant, outgoing messages are :solid and incoming ones :muted.
    VARIANTS = {
      solid: "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900",
      muted: "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100",
      tinted: "bg-red-50 text-neutral-900 dark:bg-red-950/60 dark:text-neutral-100",
      outline: "border border-black/10 bg-white text-neutral-900 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-100",
      ghost: "text-neutral-900 dark:text-neutral-100",
      destructive: "bg-red-50 text-red-800 dark:bg-red-500/15 dark:text-red-200"
    }.freeze

    # Reply quote colors: one set for the dark :solid bubble, one for every light surface.
    QUOTE_COLORS = {
      light: { link: "bg-black/5 hover:bg-black/10 focus-visible:outline-neutral-600 dark:bg-white/5 dark:hover:bg-white/10 dark:focus-visible:outline-neutral-200",
               bar: "bg-sky-600 dark:bg-sky-400", author: "text-sky-700 dark:text-sky-300" },
      solid: { link: "bg-white/10 hover:bg-white/15 focus-visible:outline-white dark:bg-neutral-900/5 dark:hover:bg-neutral-900/10 dark:focus-visible:outline-neutral-900",
               bar: "bg-sky-400 dark:bg-sky-600", author: "text-sky-300 dark:text-sky-700" }
    }.freeze

    # Shared with the menu's reaction template so new pills match server-rendered ones.
    # The ring is the color of the surface behind the thread, so pills look cut into the bubble edge.
    PILL_CLASSES = "relative inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium " \
                   "text-neutral-700 tabular-nums ring-3 ring-white after:absolute after:inset-x-0 after:-inset-y-2 " \
                   "transition-[background-color,color] duration-150 ease-out hover:bg-neutral-200 focus-visible:outline-2 " \
                   "focus-visible:outline-offset-2 focus-visible:outline-neutral-600 aria-pressed:bg-sky-100 aria-pressed:text-sky-800 " \
                   "motion-reduce:transition-none dark:bg-neutral-800 dark:text-neutral-200 dark:ring-neutral-900 " \
                   "dark:hover:bg-neutral-700 dark:focus-visible:outline-neutral-200 dark:aria-pressed:bg-sky-950 dark:aria-pressed:text-sky-200"

    TOOL_CLASSES = "flex size-7 items-center justify-center rounded-full text-neutral-500 transition-colors duration-100 " \
                   "hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-1 " \
                   "focus-visible:outline-neutral-600 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white " \
                   "dark:focus-visible:outline-neutral-200"

    STATUS_LABELS = { sending: "Sending…", delivered: "Delivered", read: "Read", failed: "Not delivered." }.freeze

    # Content inside the bubble, edge to edge, above the text (image, file card, link preview…).
    renders_one :attachment

    # Position of messages[index] in a run of consecutive messages from the same sender.
    # The block returns the sender key (e.g. the user id).
    def self.position_in_group(messages, index, &sender)
      current = sender.call(messages[index])
      same_before = index.positive? && sender.call(messages[index - 1]) == current
      same_after = index < messages.size - 1 && sender.call(messages[index + 1]) == current

      if same_before && same_after then :middle
      elsif same_before then :last
      elsif same_after then :first
      else :single
      end
    end

    # @param text [String] Plain message text (escaped, line breaks kept). Or pass a block for rich HTML.
    # @param direction [Symbol] :incoming (start side) or :outgoing (end side, current user)
    # @param variant [Symbol] :solid, :muted, :tinted, :outline, :ghost (no bubble, e.g. AI replies) or :destructive
    # @param position [Symbol] :single, :first, :middle or :last in a group from the same sender
    # @param id [String, Integer] Message id: sets id="message-<id>" and data-message-id (passed to events)
    # @param author [String] Sender name. Shown above incoming :single/:first messages, read by screen readers, used by Reply
    # @param avatar [String] Avatar URL. With avatar or initials the row reserves a gutter; the image shows on :single/:last
    # @param initials [String] Fallback when there is no avatar image
    # @param show_author [Boolean] Force the author line on or off
    # @param time [Time, String] Shown in the header, or in the footer with the status
    # @param status [Symbol] :sending, :delivered, :read or :failed (outgoing messages)
    # @param reply_to [Hash] Quote shown inside the bubble: { author:, text:, id: } or { author:, text:, href: }
    # @param reactions [Array<Hash>] [{ emoji: "👍", count: 3, pressed: true }]
    # @param tail [Symbol] :corner (tightened corner, default), :curved (iMessage-style, last bubble), :wedge (pointed with a rounded tip, last bubble) or :none
    # @param actions [Boolean, Array<Symbol>] Hover toolbar + press and hold menu. true = [:react, :reply]; also :menu
    # @param anchor [Boolean] When appended to a thread, scroll this message near the top (an AI prompt starting a turn)
    # @param classes [String] Extra classes for the row
    # @param bubble_classes [String] Extra classes for the bubble
    # @param html [Hash] Extra attributes for the row
    def initialize(text: nil, direction: :incoming, variant: nil, position: :single, id: nil, author: nil, avatar: nil,
                   initials: nil, show_author: nil, time: nil, status: nil, reply_to: nil, reactions: nil, tail: :corner, actions: false,
                   anchor: false, classes: nil, bubble_classes: nil, html: {})
      super()
      @text = text
      @direction = direction.to_sym
      @position = position.to_sym
      @status = status&.to_sym
      @variant = (variant || (@direction == :outgoing ? :solid : :muted)).to_sym
      raise ArgumentError, "direction must be one of #{DIRECTIONS.join(', ')}" unless DIRECTIONS.include?(@direction)
      raise ArgumentError, "variant must be one of #{VARIANTS.keys.join(', ')}" unless VARIANTS.key?(@variant)

      @tail = tail.to_sym
      raise ArgumentError, "tail must be one of #{TAILS.join(', ')}" unless TAILS.include?(@tail)
      raise ArgumentError, "position must be one of #{POSITIONS.join(', ')}" unless POSITIONS.include?(@position)
      raise ArgumentError, "status must be one of #{STATUSES.join(', ')}" if @status && !STATUSES.include?(@status)

      @id = id
      @author = author
      @avatar = avatar
      @initials = initials
      @show_author = show_author
      @time = time
      @reply_to = reply_to
      @reactions = Array(reactions)
      @actions = normalize_actions(actions)
      @anchor = anchor
      @classes = classes
      @bubble_classes = bubble_classes
      @html = html
    end

    attr_reader :text, :direction, :variant, :reply_to, :reactions, :actions, :status

    def ghost?
      @variant == :ghost
    end

    def outgoing?
      @direction == :outgoing
    end

    def interactive?
      @actions.any?
    end

    def dom_id
      @id.present? ? "message-#{@id}" : nil
    end

    def row_attributes
      data = {}
      if interactive? || @reactions.any? || @status == :failed
        data[:message_target] = "item"
        data[:message_id] = @id if @id.present?
        data[:message_author] = author_name if author_name
      end
      data[:message_outgoing] = "" if outgoing?
      data[:message_anchor] = "" if @anchor
      # Styling hooks: target any part from outside, e.g. *:data-[slot=message-bubble]:rounded-3xl
      data[:slot] = "message"
      data[:direction] = @direction
      data[:position] = @position
      data[:variant] = @variant
      data[:tail] = effective_tail

      @html.merge(
        id: @html[:id] || dom_id,
        class: [
          "group/message flex scroll-mt-4 flex-col",
          outgoing? ? "items-end" : "items-start",
          spaced? ? "mt-2 first:mt-0" : nil,
          @classes, @html[:class]
        ].compact.join(" "),
        data: data.merge(@html[:data] || {})
      )
    end

    def bubble_attributes
      {
        class: [
          "text-sm", ghost? ? nil : "rounded-2xl p-1", corner_classes, svg_tail ? "relative" : nil, VARIANTS[@variant],
          interactive? ? "pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]" : nil,
          @bubble_classes
        ].compact.join(" "),
        data: { slot: "message-bubble" }.merge(interactive? ? { message_target: "bubble" } : {})
      }
    end

    def bubble_row_classes
      [
        "flex w-full items-end", outgoing? ? "flex-row-reverse" : "flex-row",
        # An SVG tail sticks out 11px: widen the avatar gap, or pad the row when there is no avatar.
        tail_room? && gutter? ? "gap-5" : "gap-2",
        if tail_room? && !gutter?
          outgoing? ? "pr-3" : "pl-3"
        end
      ].compact.join(" ")
    end

    # Lines the header and footer up with the bubble: avatar gutter (w-8 + gap-2) plus room for an SVG tail.
    def gutter_padding
      # Literal class names so Tailwind can find them.
      key = [gutter?, tail_room?]
      incoming, outgoing = { [true, true] => %w[pl-13 pr-13], [true, false] => %w[pl-10 pr-10],
                             [false, true] => %w[pl-3 pr-3], [false, false] => ["", ""] }[key]
      outgoing? ? outgoing : incoming
    end

    # The tail style this bubble actually uses: ghost bubbles have none, and outline bubbles
    # can't carry an SVG tail (it has no border), so they keep the corner.
    def effective_tail
      return :none if ghost?
      return :corner if @variant == :outline && %i[curved wedge].include?(@tail)

      @tail
    end

    def corner_classes
      case effective_tail
      when :corner then CORNERS[@direction][@position]
      when :curved, :wedge then nil # The SVG tail traces the rounded corner, so the bubble keeps it
      end
    end

    # The SVG tail drawn on this bubble, if any: both on the last bubble of a group.
    def svg_tail
      case effective_tail
      when :curved then TAIL_PATHS[:curved] if %i[single last].include?(@position)
      when :wedge then TAIL_PATHS[:wedge] if %i[single last].include?(@position)
      end
    end

    def svg_tail_classes
      tail = svg_tail
      ["absolute", tail[:edge], tail[:size], tail[:side][@direction], TAIL_COLORS[@variant]].join(" ")
    end

    # Every bubble of a curved / wedge style leaves room for the tail, so the group stays aligned.
    def tail_room?
      %i[curved wedge].include?(effective_tail)
    end

    # A gutter for the avatar when any avatar data is given; the image only on the bubble with the tail.
    def gutter?
      @avatar.present? || @initials.present?
    end

    def show_avatar?
      gutter? && %i[single last].include?(@position)
    end

    def avatar_url
      @avatar
    end

    def initials
      @initials.presence || author_name.to_s.split.map { |word| word[0] }.first(2).join.upcase
    end

    def author_name
      @author.presence || (outgoing? ? "You" : nil)
    end

    def show_author?
      return @show_author unless @show_author.nil?

      !outgoing? && @author.present? && %i[single first].include?(@position)
    end

    def time_tag
      return nil if @time.blank?

      if @time.respond_to?(:strftime)
        helpers.tag.time(@time.strftime("%-l:%M %p"), datetime: @time.iso8601)
      else
        helpers.tag.span(@time)
      end
    end

    def header_time?
      show_author? && @status.nil?
    end

    def footer?
      @status.present? || (@time.present? && !header_time?)
    end

    def status_label
      STATUS_LABELS[@status]
    end

    def quote_href
      return nil unless @reply_to

      @reply_to[:href] || (@reply_to[:id].present? ? "#message-#{@reply_to[:id]}" : nil)
    end

    def quote_colors
      QUOTE_COLORS[@variant == :solid ? :solid : :light]
    end

    # Ghost messages (AI replies) take the full width; bubbles stop at 80%.
    def content_classes
      ghost? ? "relative w-full min-w-0" : "relative max-w-[80%]"
    end

    def text_classes
      ["leading-relaxed text-pretty break-words", ghost? ? nil : "px-2.5 py-1"].compact.join(" ")
    end

    def toolbar_classes
      # Ghost messages are full width: their actions sit underneath and stay visible.
      return "-ml-1.5 mt-1 flex items-center gap-0.5" if ghost?

      [
        "absolute top-1/2 flex -translate-y-1/2 items-center gap-0.5 opacity-0 transition-opacity duration-150 ease-out",
        "group-focus-within/message:opacity-100 group-hover/message:opacity-100 pointer-coarse:sr-only motion-reduce:transition-none",
        outgoing? ? "right-full mr-1 flex-row-reverse" : "left-full ml-1"
      ].join(" ")
    end

    def reactions_classes
      incoming, outgoing = { [true, true] => %w[pl-15 pr-15], [true, false] => %w[pl-12 pr-12],
                             [false, true] => %w[pl-5 pr-5], [false, false] => %w[pl-2 pr-2] }[[gutter?, tail_room?]]
      inset = outgoing? ? "justify-end #{outgoing}" : incoming
      ["relative -mt-1.5 flex flex-wrap gap-1", inset].join(" ")
    end

    def show_reactions_container?
      interactive? || @reactions.any?
    end

    private

    # Grouped bubbles sit closer together; a new sender gets more room.
    def spaced?
      %i[single first].include?(@position)
    end

    def normalize_actions(actions)
      list = case actions
             when true then %i[react reply]
             when false, nil then []
             else Array(actions).map(&:to_sym)
             end
      unknown = list - TOOLBAR_ACTIONS
      raise ArgumentError, "unknown action(s): #{unknown.join(', ')}. Use #{TOOLBAR_ACTIONS.join(', ')}" if unknown.any?

      list
    end
  end
end
